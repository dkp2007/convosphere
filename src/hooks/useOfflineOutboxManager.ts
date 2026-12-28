import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "../lib/supabaseBackend";
import toast from "react-hot-toast";
import { api } from "../lib/supabaseApi";
import { captureAppException } from "../lib/errorMonitoring";
import {
  deleteQueuedMessage,
  enqueueOutgoingMessage,
  getQueuedMessagePreview,
  listQueuedMessages,
  listResendReceipts,
  recordResendReceipt,
  requestOutboxBackgroundSync,
  updateQueuedMessage,
  type OutboxMessagePayload,
  type QueuedOutgoingMessage,
  type ResendReceipt,
} from "../utils/offlineOutbox";
import { getErrorMessage, isLikelyNetworkError } from "../utils/reliability";
import { SoundManager } from "../utils/sounds";
import {
  buildSendMessageArgs,
  requireSuccessfulSendResult,
  type SendMessageResult,
} from "../services/messageSendService";

const OUTBOX_STALE_SENDING_MS = 15000;

function getOutboxRetryDelay(attempt: number) {
  return Math.min(30000, Math.max(3000, 1000 * 2 ** Math.min(attempt, 5)));
}

function isPermanentOutboxError(error: unknown) {
  const message = getErrorMessage(error, "").toLowerCase();
  return [
    "client send id conflict",
    "belongs to another chat",
    "not a member",
    "chat not found",
    "blocked",
    "invalid client send id",
    "upload a file",
  ].some((needle) => message.includes(needle));
}

type UseOfflineOutboxManagerArgs = {
  userId: string;
  sessionToken: string | null | undefined;
  isOnline: boolean;
  selectedChatId: string | null;
  onResetComposer: () => void;
  onMessageSendIdle: () => void;
};

export function useOfflineOutboxManager({
  userId,
  sessionToken,
  isOnline,
  selectedChatId,
  onResetComposer,
  onMessageSendIdle,
}: UseOfflineOutboxManagerArgs) {
  const [offlineOutbox, setOfflineOutbox] = useState<QueuedOutgoingMessage[]>([]);
  const [resendReceipts, setResendReceipts] = useState<ResendReceipt[]>([]);
  const [isOutboxRetrying, setIsOutboxRetrying] = useState(false);
  const outboxRetryRef = useRef(false);

  const sendMessage = useMutation(api.chats.sendMessage);
  const markRead = useMutation(api.chats.markRead);
  const setTyping = useMutation(api.chats.setTyping);

  const refreshOfflineOutbox = useCallback(async () => {
    try {
      const [queued, receipts] = await Promise.all([
        listQueuedMessages(userId),
        listResendReceipts(userId),
      ]);
      setOfflineOutbox(queued);
      setResendReceipts(receipts);
    } catch (error) {
      console.error("Offline outbox refresh failed", error);
      captureAppException(error, { source: "offline_outbox_refresh" });
    }
  }, [userId]);

  const drainOfflineOutbox = useCallback(async () => {
    if (!sessionToken || !isOnline || outboxRetryRef.current) return;
    outboxRetryRef.current = true;
    let deliveredCount = 0;

    try {
      const queuedMessages = await listQueuedMessages(userId);
      const now = Date.now();
      const dueMessages = queuedMessages.filter((message) => {
        if (message.status === "conflict") return false;
        if (message.nextAttemptAt > now) return false;
        if (message.status !== "sending") return true;
        return now - message.updatedAt > OUTBOX_STALE_SENDING_MS;
      });

      if (dueMessages.length === 0) {
        setOfflineOutbox(queuedMessages);
        return;
      }

      setIsOutboxRetrying(true);
      for (const queuedMessage of dueMessages) {
        const attempt = queuedMessage.attempt + 1;
        await updateQueuedMessage(queuedMessage.clientSendId, {
          status: "sending",
          attempt,
          error: undefined,
          updatedAt: Date.now(),
        });
        await refreshOfflineOutbox();

        try {
          const result = requireSuccessfulSendResult((await sendMessage(
            buildSendMessageArgs(sessionToken, queuedMessage)
          )) as SendMessageResult);
          await recordResendReceipt({
            clientSendId: queuedMessage.clientSendId,
            userId,
            chatId: queuedMessage.chatId,
            serverMessageId: String(result.messageId),
            contentPreview: getQueuedMessagePreview(queuedMessage),
            attempt,
            sentAt: Date.now(),
          });
          await deleteQueuedMessage(queuedMessage.clientSendId);
          deliveredCount += 1;

          if (selectedChatId === queuedMessage.chatId) {
            void markRead({ sessionToken, chatId: queuedMessage.chatId as never });
          }
        } catch (error) {
          const permanent = isPermanentOutboxError(error) || !isLikelyNetworkError(error);
          await updateQueuedMessage(queuedMessage.clientSendId, {
            status: permanent ? "conflict" : "failed",
            attempt,
            error: getErrorMessage(error, "Could not resend this message."),
            nextAttemptAt: permanent
              ? Date.now() + 60 * 60 * 1000
              : Date.now() + getOutboxRetryDelay(attempt),
          });
        }
      }
    } finally {
      outboxRetryRef.current = false;
      setIsOutboxRetrying(false);
      await refreshOfflineOutbox();
      if (deliveredCount > 0) {
        SoundManager.playMessageSent();
        toast.success(
          `${deliveredCount} queued message${deliveredCount === 1 ? "" : "s"} delivered.`
        );
      }
    }
  }, [
    isOnline,
    markRead,
    refreshOfflineOutbox,
    selectedChatId,
    sendMessage,
    sessionToken,
    userId,
  ]);

  const enqueueMessageForRetry = useCallback(
    async (payload: OutboxMessagePayload, clientSendId: string, error?: string) => {
      await enqueueOutgoingMessage({
        clientSendId,
        userId,
        chatId: payload.chatId,
        payload,
        status: error ? "failed" : "queued",
        attempt: 0,
        error,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        nextAttemptAt: Date.now(),
      });
      void requestOutboxBackgroundSync().catch((syncError) => {
        console.warn("Background outbox sync registration failed", syncError);
      });
      await refreshOfflineOutbox();
      onResetComposer();
      if (sessionToken) {
        void setTyping({ sessionToken, chatId: payload.chatId as never, isTyping: false });
      }
      onMessageSendIdle();
      SoundManager.playDing();
    },
    [onMessageSendIdle, onResetComposer, refreshOfflineOutbox, sessionToken, setTyping, userId]
  );

  useEffect(() => {
    void refreshOfflineOutbox();
  }, [refreshOfflineOutbox]);

  useEffect(() => {
    if (!isOnline || offlineOutbox.length === 0) return;
    void drainOfflineOutbox();
    let interval: number | null = null;
    const startPolling = () => {
      if (document.visibilityState === "visible" && interval === null) {
        interval = window.setInterval(() => {
          void drainOfflineOutbox();
        }, 30000);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void drainOfflineOutbox();
        startPolling();
      } else if (interval !== null) {
        window.clearInterval(interval);
        interval = null;
      }
    };
    startPolling();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      if (interval !== null) window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [drainOfflineOutbox, isOnline, offlineOutbox.length]);

  return {
    offlineOutbox,
    resendReceipts,
    isOutboxRetrying,
    refreshOfflineOutbox,
    drainOfflineOutbox,
    enqueueMessageForRetry,
  };
}
