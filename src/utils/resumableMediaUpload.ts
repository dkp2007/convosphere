import type { MessageType } from "../lib/appTypes";

const DB_NAME = "convosphere-media-upload-queue";
const DB_VERSION = 1;
const STORE_NAME = "uploads";

export type MediaUploadPurpose = "message" | "story" | "avatar" | "chat_background" | "other";
export type MediaUploadKind = Extract<MessageType, "image" | "video" | "audio" | "file">;
export type MediaUploadStatus = "queued" | "uploading" | "processing" | "failed";

export type MediaUploadJob = {
  clientUploadId: string;
  userId: string;
  purpose: MediaUploadPurpose;
  chatId?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  mediaKind: MediaUploadKind;
  fileBlob: Blob;
  assetId?: string;
  status: MediaUploadStatus;
  progress: number;
  attempt: number;
  error?: string;
  createdAt: number;
  updatedAt: number;
};

let dbPromise: Promise<IDBDatabase> | null = null;

function requestToPromise<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Media upload queue failed."));
  });
}

function waitForTransaction(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Media queue transaction failed."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Media queue transaction aborted."));
  });
}

function openUploadDb() {
  if (typeof indexedDB === "undefined") {
    throw new Error("Resumable uploads are not available in this browser.");
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      const store = db.objectStoreNames.contains(STORE_NAME)
        ? request.transaction!.objectStore(STORE_NAME)
        : db.createObjectStore(STORE_NAME, { keyPath: "clientUploadId" });
      if (!store.indexNames.contains("by_userId")) {
        store.createIndex("by_userId", "userId", { unique: false });
      }
      if (!store.indexNames.contains("by_status")) {
        store.createIndex("by_status", "status", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open media upload queue."));
  });

  return dbPromise;
}

export function createMediaUploadId(userId: string) {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `mu_${userId.slice(0, 10)}_${Date.now().toString(36)}_${random}`.slice(0, 128);
}

export async function createMediaUploadJob(args: {
  userId: string;
  purpose: MediaUploadPurpose;
  chatId?: string;
  file: File;
  mediaKind: MediaUploadKind;
}) {
  const now = Date.now();
  const job: MediaUploadJob = {
    clientUploadId: createMediaUploadId(args.userId),
    userId: args.userId,
    purpose: args.purpose,
    chatId: args.chatId,
    fileName: args.file.name || "upload",
    mimeType: args.file.type || "application/octet-stream",
    sizeBytes: args.file.size,
    mediaKind: args.mediaKind,
    fileBlob: args.file,
    status: "queued",
    progress: 0,
    attempt: 0,
    createdAt: now,
    updatedAt: now,
  };
  await putMediaUploadJob(job);
  return job;
}

export async function putMediaUploadJob(job: MediaUploadJob) {
  const db = await openUploadDb();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).put({ ...job, updatedAt: Date.now() });
  await waitForTransaction(transaction);
}

export async function updateMediaUploadJob(
  clientUploadId: string,
  patch: Partial<Omit<MediaUploadJob, "clientUploadId">>
) {
  const db = await openUploadDb();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  const store = transaction.objectStore(STORE_NAME);
  const existing = await requestToPromise<MediaUploadJob | undefined>(store.get(clientUploadId));
  if (!existing) {
    await waitForTransaction(transaction);
    return null;
  }
  const next = { ...existing, ...patch, updatedAt: Date.now() };
  store.put(next);
  await waitForTransaction(transaction);
  return next;
}

export async function deleteMediaUploadJob(clientUploadId: string) {
  const db = await openUploadDb();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).delete(clientUploadId);
  await waitForTransaction(transaction);
}

export async function listPendingMediaUploadJobs(userId: string) {
  const db = await openUploadDb();
  const transaction = db.transaction(STORE_NAME, "readonly");
  const jobs = await requestToPromise<MediaUploadJob[]>(
    transaction.objectStore(STORE_NAME).index("by_userId").getAll(userId)
  );
  await waitForTransaction(transaction);
  return jobs.sort((a, b) => a.createdAt - b.createdAt);
}
