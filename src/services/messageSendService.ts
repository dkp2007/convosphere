import type { QueuedOutgoingMessage } from "../utils/offlineOutbox";

export type SendMessageResult = {
  ok?: boolean;
  messageId?: string;
  error?: string;
  blockedUntil?: number | null;
  deduped?: boolean;
};

export function requireSuccessfulSendResult(result: SendMessageResult) {
  if (result?.ok === false) {
    throw new Error(result.error ?? "Could not send message.");
  }
  if (!result?.messageId) {
    throw new Error("Message send did not return a server receipt.");
  }
  return result as SendMessageResult & { messageId: string };
}

export function buildSendMessageArgs(
  sessionToken: string,
  message: Pick<QueuedOutgoingMessage, "clientSendId" | "payload">
) {
  const payload = message.payload;
  return {
    sessionToken,
    chatId: payload.chatId as never,
    clientSendId: message.clientSendId,
    mediaAssetId: payload.mediaAssetId ? (payload.mediaAssetId as never) : undefined,
    content: payload.content,
    messageType: payload.messageType,
    gamePayload: payload.gamePayload,
    attachmentStorageId: payload.attachmentStorageId
      ? (payload.attachmentStorageId as never)
      : undefined,
    attachmentUrl: payload.attachmentUrl,
    attachmentMimeType: payload.attachmentMimeType ?? undefined,
    fileName: payload.fileName,
    fileSize: payload.fileSize,
    audioTranscription: payload.audioTranscription,
    audioWaveform: payload.audioWaveform,
    screenEffect: payload.screenEffect,
    replyToMessageId: payload.replyToMessageId ? (payload.replyToMessageId as never) : undefined,
    forwardedFromMessageId: payload.forwardedFromMessageId
      ? (payload.forwardedFromMessageId as never)
      : undefined,
    sharedContactUserId: payload.sharedContactUserId
      ? (payload.sharedContactUserId as never)
      : undefined,
    pollOptions: payload.pollOptions,
    expiresInSeconds: payload.expiresInSeconds,
  } as never;
}
