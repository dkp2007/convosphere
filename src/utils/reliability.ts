export type RetryStatus = "idle" | "running" | "retrying" | "failed" | "succeeded";

export type TransferStatus =
  | "idle"
  | "preparing"
  | "uploading"
  | "processing"
  | "retrying"
  | "failed"
  | "succeeded";

export type TransferState = {
  status: TransferStatus;
  progress: number;
  attempt: number;
  fileName?: string;
  error?: string;
};

type RetryOptions = {
  attempts?: number;
  baseDelayMs?: number;
  shouldRetry?: (error: unknown) => boolean;
  onRetry?: (attempt: number, error: unknown) => void;
};

type UploadOptions = RetryOptions & {
  contentType?: string;
  onProgress?: (progress: number) => void;
};

export const idleTransferState: TransferState = {
  status: "idle",
  progress: 0,
  attempt: 0,
};

export function getErrorMessage(error: unknown, fallback = "Something went wrong.") {
  return error instanceof Error ? error.message : fallback;
}

export function isLikelyNetworkError(error: unknown) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  if (!(error instanceof Error)) return true;
  const message = error.message.toLowerCase();
  return [
    "network",
    "failed to fetch",
    "load failed",
    "timeout",
    "offline",
    "socket",
    "connection",
  ].some((needle) => message.includes(needle));
}

const wait = (delayMs: number) =>
  new Promise((resolve) => window.setTimeout(resolve, delayMs));

export async function retryAsync<T>(
  operation: () => Promise<T>,
  {
    attempts = 3,
    baseDelayMs = 600,
    shouldRetry = isLikelyNetworkError,
    onRetry,
  }: RetryOptions = {}
) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt >= attempts || !shouldRetry(error)) {
        throw error;
      }
      onRetry?.(attempt + 1, error);
      await wait(baseDelayMs * attempt);
    }
  }
  throw lastError;
}

function uploadOnce<TPayload>(
  uploadUrl: string,
  file: File,
  { contentType, onProgress }: UploadOptions = {}
) {
  return new Promise<TPayload>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", uploadUrl);
    request.responseType = "json";
    request.setRequestHeader("Content-Type", contentType || file.type || "application/octet-stream");

    request.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      onProgress?.(Math.max(1, Math.min(96, Math.round((event.loaded / event.total) * 96))));
    };

    request.onerror = () => reject(new Error("Network error while uploading file."));
    request.ontimeout = () => reject(new Error("Upload timed out."));
    request.onload = () => {
      if (request.status < 200 || request.status >= 300) {
        reject(new Error(`Upload failed with status ${request.status}.`));
        return;
      }
      onProgress?.(98);
      resolve(request.response as TPayload);
    };

    request.send(file);
  });
}

export async function uploadFileWithProgress<TPayload>(
  uploadUrl: string,
  file: File,
  options: UploadOptions = {}
) {
  return await retryAsync(
    () => uploadOnce<TPayload>(uploadUrl, file, options),
    {
      attempts: options.attempts,
      baseDelayMs: options.baseDelayMs,
      shouldRetry: options.shouldRetry,
      onRetry: options.onRetry,
    }
  );
}
