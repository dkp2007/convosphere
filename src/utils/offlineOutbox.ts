import type {
  GamePayload,
  MessageRecord,
  MessageType,
  ScreenEffectType,
  UserProfile,
} from "../lib/appTypes";

const DB_NAME = "convosphere-offline-outbox";
const DB_VERSION = 1;
const MESSAGE_STORE = "messages";
const RECEIPT_STORE = "receipts";
const MAX_RESEND_RECEIPTS = 30;

export type QueuedMessageStatus = "queued" | "sending" | "failed" | "conflict" | "sent";

export type OutboxMessagePayload = {
  chatId: string;
  content: string;
  messageType: MessageType;
  mediaAssetId?: string;
  gamePayload?: GamePayload;
  attachmentStorageId?: string;
  attachmentUrl?: string;
  attachmentMimeType?: string | null;
  fileName?: string;
  fileSize?: number;
  audioTranscription?: string;
  audioWaveform?: number[];
  screenEffect?: ScreenEffectType;
  replyToMessageId?: string;
  forwardedFromMessageId?: string;
  sharedContactUserId?: string;
  pollOptions?: string[];
  expiresInSeconds?: number;
};

export type QueuedOutgoingMessage = {
  clientSendId: string;
  userId: string;
  chatId: string;
  payload: OutboxMessagePayload;
  status: QueuedMessageStatus;
  attempt: number;
  error?: string;
  serverMessageId?: string;
  createdAt: number;
  updatedAt: number;
  nextAttemptAt: number;
  sentAt?: number;
};

export type ResendReceipt = {
  clientSendId: string;
  userId: string;
  chatId: string;
  serverMessageId: string;
  contentPreview: string;
  attempt: number;
  sentAt: number;
};

let dbPromise: Promise<IDBDatabase> | null = null;

function ensureIndexedDb() {
  if (typeof indexedDB === "undefined") {
    throw new Error("Offline outbox is not available in this browser.");
  }
}

function requestToPromise<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

function waitForTransaction(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Offline outbox transaction failed."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Offline outbox transaction was aborted."));
  });
}

function openOutboxDb() {
  ensureIndexedDb();
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      const messages = db.objectStoreNames.contains(MESSAGE_STORE)
        ? request.transaction!.objectStore(MESSAGE_STORE)
        : db.createObjectStore(MESSAGE_STORE, { keyPath: "clientSendId" });
      if (!messages.indexNames.contains("by_userId")) {
        messages.createIndex("by_userId", "userId", { unique: false });
      }
      if (!messages.indexNames.contains("by_chatId")) {
        messages.createIndex("by_chatId", "chatId", { unique: false });
      }
      if (!messages.indexNames.contains("by_status")) {
        messages.createIndex("by_status", "status", { unique: false });
      }

      const receipts = db.objectStoreNames.contains(RECEIPT_STORE)
        ? request.transaction!.objectStore(RECEIPT_STORE)
        : db.createObjectStore(RECEIPT_STORE, { keyPath: "clientSendId" });
      if (!receipts.indexNames.contains("by_userId")) {
        receipts.createIndex("by_userId", "userId", { unique: false });
      }
      if (!receipts.indexNames.contains("by_chatId")) {
        receipts.createIndex("by_chatId", "chatId", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open offline outbox."));
  });

  return dbPromise;
}

function normalizeQueuedMessage(message: QueuedOutgoingMessage): QueuedOutgoingMessage {
  const now = Date.now();
  return {
    ...message,
    attempt: Math.max(0, message.attempt),
    status: message.status ?? "queued",
    createdAt: message.createdAt || now,
    updatedAt: now,
    nextAttemptAt: message.nextAttemptAt || now,
  };
}

export function createClientSendId(userId: string) {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `cs_${userId.slice(0, 10)}_${Date.now().toString(36)}_${random}`.slice(0, 128);
}

export async function requestOutboxBackgroundSync() {
  if (
    typeof navigator === "undefined" ||
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("SyncManager" in window)
  ) {
    return;
  }

  const registration = (await navigator.serviceWorker.ready) as ServiceWorkerRegistration & {
    sync?: { register: (tag: string) => Promise<void> };
  };
  await registration.sync?.register("convosphere-outbox-sync");
}

export async function enqueueOutgoingMessage(message: QueuedOutgoingMessage) {
  const db = await openOutboxDb();
  const transaction = db.transaction(MESSAGE_STORE, "readwrite");
  const store = transaction.objectStore(MESSAGE_STORE);
  const existing = await requestToPromise<QueuedOutgoingMessage | undefined>(
    store.get(message.clientSendId)
  );
  const normalized = normalizeQueuedMessage({
    ...(existing ?? message),
    ...message,
    status: message.status === "sent" ? "sent" : message.status ?? existing?.status ?? "queued",
    attempt: existing?.attempt ?? message.attempt,
    error: message.error,
  });
  store.put(normalized);
  await waitForTransaction(transaction);
  return normalized;
}

export async function listQueuedMessages(userId: string) {
  const db = await openOutboxDb();
  const transaction = db.transaction(MESSAGE_STORE, "readonly");
  const messages = await requestToPromise<QueuedOutgoingMessage[]>(
    transaction.objectStore(MESSAGE_STORE).index("by_userId").getAll(userId)
  );
  await waitForTransaction(transaction);
  return messages
    .filter((message) => message.status !== "sent")
    .sort((a, b) => a.createdAt - b.createdAt);
}

export async function updateQueuedMessage(
  clientSendId: string,
  patch: Partial<QueuedOutgoingMessage>
) {
  const db = await openOutboxDb();
  const transaction = db.transaction(MESSAGE_STORE, "readwrite");
  const store = transaction.objectStore(MESSAGE_STORE);
  const existing = await requestToPromise<QueuedOutgoingMessage | undefined>(store.get(clientSendId));
  if (!existing) {
    await waitForTransaction(transaction);
    return null;
  }
  const next = normalizeQueuedMessage({
    ...existing,
    ...patch,
    clientSendId,
    updatedAt: Date.now(),
  });
  store.put(next);
  await waitForTransaction(transaction);
  return next;
}

export async function deleteQueuedMessage(clientSendId: string) {
  const db = await openOutboxDb();
  const transaction = db.transaction(MESSAGE_STORE, "readwrite");
  transaction.objectStore(MESSAGE_STORE).delete(clientSendId);
  await waitForTransaction(transaction);
}

function buildContentPreview(message: QueuedOutgoingMessage) {
  const content = message.payload.content.trim();
  if (content.startsWith("{") && content.includes('"algorithm":"ECDH-AES-GCM"')) {
    return "Encrypted message resent";
  }
  if (content) {
    return content.length > 80 ? `${content.slice(0, 77)}...` : content;
  }
  return `${message.payload.messageType[0].toUpperCase()}${message.payload.messageType.slice(1)} resent`;
}

export async function recordResendReceipt(receipt: Omit<ResendReceipt, "contentPreview"> & {
  contentPreview?: string;
}) {
  const db = await openOutboxDb();
  const transaction = db.transaction(RECEIPT_STORE, "readwrite");
  const store = transaction.objectStore(RECEIPT_STORE);
  store.put({
    ...receipt,
    contentPreview: receipt.contentPreview || "Message resent",
  });
  const receipts = await requestToPromise<ResendReceipt[]>(
    store.index("by_userId").getAll(receipt.userId)
  );
  receipts
    .sort((a, b) => b.sentAt - a.sentAt)
    .slice(MAX_RESEND_RECEIPTS)
    .forEach((item) => store.delete(item.clientSendId));
  await waitForTransaction(transaction);
}

export async function listResendReceipts(userId: string) {
  const db = await openOutboxDb();
  const transaction = db.transaction(RECEIPT_STORE, "readonly");
  const receipts = await requestToPromise<ResendReceipt[]>(
    transaction.objectStore(RECEIPT_STORE).index("by_userId").getAll(userId)
  );
  await waitForTransaction(transaction);
  return receipts.sort((a, b) => b.sentAt - a.sentAt);
}

export async function removeResendReceipt(clientSendId: string) {
  const db = await openOutboxDb();
  const transaction = db.transaction(RECEIPT_STORE, "readwrite");
  transaction.objectStore(RECEIPT_STORE).delete(clientSendId);
  await waitForTransaction(transaction);
}

export function queuedMessageToRecord(
  message: QueuedOutgoingMessage,
  sender: UserProfile | null
): MessageRecord {
  const payload = message.payload;
  const pollOptions =
    payload.messageType === "poll"
      ? (payload.pollOptions ?? []).map((option, index) => ({
          id: `${message.clientSendId}-${index}`,
          label: option,
          voteCount: 0,
          selectedByMe: false,
        }))
      : [];
  const status =
    message.status === "sending" ||
    message.status === "failed" ||
    message.status === "conflict"
      ? message.status
      : "queued";

  return {
    id: message.clientSendId,
    chatId: message.chatId,
    senderId: message.userId,
    clientSendId: message.clientSendId,
    mediaAssetId: null,
    content: payload.content,
    messageType: payload.messageType,
    gamePayload: payload.gamePayload ?? null,
    attachmentUrl: payload.attachmentUrl ?? "",
    thumbnailUrl: null,
    mediaScanStatus: null,
    mediaTranscodeStatus: null,
    mediaThumbnailStatus: null,
    mediaProcessingStatus: null,
    mediaProcessingDetails: null,
    attachmentMimeType: payload.attachmentMimeType ?? null,
    attachmentDeletedAt: null,
    fileName: payload.fileName ?? "",
    fileSize: payload.fileSize ?? 0,
    audioTranscription: payload.audioTranscription ?? null,
    audioWaveform: payload.audioWaveform ?? null,
    screenEffect: payload.screenEffect ?? null,
    replyToMessageId: payload.replyToMessageId ?? null,
    editedAt: null,
    editCount: 0,
    forwardedFromMessageId: payload.forwardedFromMessageId ?? null,
    expiresAt: payload.expiresInSeconds
      ? message.createdAt + payload.expiresInSeconds * 1000
      : null,
    sharedContact: null,
    pollOptions,
    reactions: [],
    replyPreview: null,
    status,
    createdAt: message.createdAt,
    sender,
  };
}

export function getQueuedMessagePreview(message: QueuedOutgoingMessage) {
  return buildContentPreview(message);
}
