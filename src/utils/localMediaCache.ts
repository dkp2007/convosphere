type MediaCacheRecord = {
  messageId: string;
  blob: Blob;
  fileName: string;
  mediaType: string;
  cachedAt: number;
};

const DB_NAME = "convosphere-media-cache";
const STORE_NAME = "message-media";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onerror = () => reject(request.error);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "messageId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

export async function saveMediaToDevice(record: MediaCacheRecord) {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.objectStore(STORE_NAME).put(record);
  });
  database.close();
}

export async function readMediaFromDevice(messageId: string): Promise<MediaCacheRecord | null> {
  const database = await openDatabase();
  const result = await new Promise<MediaCacheRecord | null>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(messageId);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve((request.result as MediaCacheRecord | undefined) ?? null);
  });
  database.close();
  return result;
}
