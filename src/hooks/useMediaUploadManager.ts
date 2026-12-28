import { useCallback, useEffect, useState } from "react";
import { useMutation } from "../lib/supabaseBackend";
import { api } from "../lib/supabaseApi";
import { supabase } from "../lib/supabaseClient";
import { captureAppException } from "../lib/errorMonitoring";
import { createMediaThumbnail } from "../utils/mediaThumbnails";
import {
  createMediaUploadJob,
  deleteMediaUploadJob,
  listPendingMediaUploadJobs,
  updateMediaUploadJob,
  type MediaUploadJob,
  type MediaUploadKind,
  type MediaUploadPurpose,
} from "../utils/resumableMediaUpload";
import {
  getErrorMessage,
  retryAsync,
  type TransferState,
} from "../utils/reliability";

export type UploadedMediaAsset = {
  mediaAssetId: string;
  storageId: string;
  fileUrl: string;
  thumbnailUrl: string;
};

type SignedStorageUpload = {
  mediaAssetId?: string;
  storageId: string;
  bucket: string;
  path: string;
  uploadToken: string;
};

type UseMediaUploadManagerArgs = {
  userId: string;
  sessionToken: string | null | undefined;
  isOnline: boolean;
  selectedChatId: string | null;
  attachmentStorageId: string | null;
  onResumedMessageUpload?: (job: MediaUploadJob, asset: UploadedMediaAsset) => void;
  onResumeProgress?: (state: TransferState) => void;
};

export function useMediaUploadManager({
  userId,
  sessionToken,
  isOnline,
  selectedChatId,
  attachmentStorageId,
  onResumedMessageUpload,
  onResumeProgress,
}: UseMediaUploadManagerArgs) {
  const [pendingMediaUploads, setPendingMediaUploads] = useState<MediaUploadJob[]>([]);

  const requestMediaUpload = useMutation(api.media.requestUpload);
  const completeMediaUpload = useMutation(api.media.completeUpload);
  const generateThumbnailUploadUrl = useMutation(api.media.generateThumbnailUploadUrl);

  const uploadSignedStorageFile = useCallback(
    async (
      target: SignedStorageUpload,
      file: File,
      onStateChange?: (state: TransferState) => void
    ) => {
      onStateChange?.({
        status: "uploading",
        progress: 8,
        attempt: 1,
        fileName: file.name,
      });
      const { error } = await supabase.storage
        .from(target.bucket)
        .uploadToSignedUrl(target.path, target.uploadToken, file, {
          contentType: file.type || "application/octet-stream",
          upsert: true,
        });
      if (error) {
        throw error;
      }
      onStateChange?.({
        status: "uploading",
        progress: 98,
        attempt: 1,
        fileName: file.name,
      });
      return { storageId: target.storageId || target.path };
    },
    []
  );

  const refreshPendingMediaUploads = useCallback(async () => {
    const jobs = await listPendingMediaUploadJobs(userId);
    setPendingMediaUploads(jobs);
    return jobs;
  }, [userId]);

  const performMediaUploadJob = useCallback(
    async (
      job: MediaUploadJob,
      onStateChange?: (state: TransferState) => void
    ): Promise<UploadedMediaAsset> => {
      if (!sessionToken) {
        throw new Error("No active session.");
      }
      const file = new File([job.fileBlob], job.fileName, {
        type: job.mimeType || "application/octet-stream",
      });

      onStateChange?.({
        status: "preparing",
        progress: 2,
        attempt: job.attempt + 1,
        fileName: file.name,
      });
      await updateMediaUploadJob(job.clientUploadId, {
        status: "uploading",
        progress: 2,
        attempt: job.attempt + 1,
        error: undefined,
      });

      const prepared = await retryAsync(
        () =>
          requestMediaUpload({
            sessionToken,
            clientUploadId: job.clientUploadId,
            fileName: job.fileName,
            mimeType: job.mimeType,
            sizeBytes: job.sizeBytes,
            mediaKind: job.mediaKind,
            purpose: job.purpose,
            chatId: job.chatId ? (job.chatId as never) : undefined,
          }),
        {
          onRetry: (attempt, error) =>
            onStateChange?.({
              status: "retrying",
              progress: 2,
              attempt,
              fileName: file.name,
              error: getErrorMessage(error, "Could not prepare upload."),
            }),
        }
      );
      await updateMediaUploadJob(job.clientUploadId, {
        assetId: prepared.mediaAssetId,
        progress: 4,
      });

      const thumbnail = await createMediaThumbnail(file);
      let thumbnailStorageId: string | undefined;
      if (thumbnail) {
        const thumbnailUpload = await retryAsync(
          () =>
            generateThumbnailUploadUrl({
              sessionToken,
              mediaAssetId: prepared.mediaAssetId as never,
            }),
          { attempts: 2 }
        );
        const thumbnailPayload = await retryAsync(
          () => uploadSignedStorageFile(thumbnailUpload as SignedStorageUpload, thumbnail.file),
          { attempts: 2 }
        );
        thumbnailStorageId = thumbnailPayload.storageId;
      }

      const payload = await retryAsync(
        () => uploadSignedStorageFile(prepared as SignedStorageUpload, file, onStateChange),
        {
        onRetry: (attempt, error) =>
          onStateChange?.({
            status: "retrying",
            progress: 0,
            attempt,
            fileName: file.name,
            error: getErrorMessage(error, "Upload failed."),
          }),
        }
      );

      onStateChange?.({
        status: "processing",
        progress: 99,
        attempt: 1,
        fileName: file.name,
      });
      await updateMediaUploadJob(job.clientUploadId, {
        status: "processing",
        progress: 99,
      });

      const resolved = await retryAsync(
        () =>
          completeMediaUpload({
            sessionToken,
            mediaAssetId: prepared.mediaAssetId as never,
            storageId: payload.storageId as never,
            thumbnailStorageId: thumbnailStorageId ? (thumbnailStorageId as never) : undefined,
            width: thumbnail?.width,
            height: thumbnail?.height,
            durationMs: thumbnail?.durationMs,
          }),
        {
          onRetry: (attempt, error) =>
            onStateChange?.({
              status: "retrying",
              progress: 99,
              attempt,
              fileName: file.name,
              error: getErrorMessage(error, "Could not resolve uploaded media."),
            }),
        }
      );
      await deleteMediaUploadJob(job.clientUploadId);
      onStateChange?.({
        status: "succeeded",
        progress: 100,
        attempt: 1,
        fileName: file.name,
      });
      return {
        mediaAssetId: String(prepared.mediaAssetId),
        storageId: payload.storageId,
        fileUrl: resolved.cdnUrl || resolved.deliveryUrl || "",
        thumbnailUrl: resolved.thumbnailUrl || "",
      };
    },
    [completeMediaUpload, generateThumbnailUploadUrl, requestMediaUpload, sessionToken, uploadSignedStorageFile]
  );

  const uploadFileToSupabaseStorage = useCallback(
    async (
      file: File,
      onStateChange?: (state: TransferState) => void,
      options: {
        purpose?: MediaUploadPurpose;
        chatId?: string;
        mediaKind?: MediaUploadKind;
      } = {}
    ) => {
      const mediaKind =
        options.mediaKind ??
        (file.type.startsWith("image/")
          ? "image"
          : file.type.startsWith("video/")
            ? "video"
            : file.type.startsWith("audio/")
              ? "audio"
              : "file");
      const job = await createMediaUploadJob({
        userId,
        purpose: options.purpose ?? "other",
        chatId: options.chatId,
        file,
        mediaKind,
      });
      try {
        const asset = await performMediaUploadJob(job, onStateChange);
        await refreshPendingMediaUploads();
        return asset;
      } catch (error) {
        await updateMediaUploadJob(job.clientUploadId, {
          status: "failed",
          error: getErrorMessage(error, "Upload failed."),
        });
        await refreshPendingMediaUploads();
        captureAppException(error, {
          source: "media_upload",
          purpose: options.purpose ?? "other",
          mediaKind,
          fileName: file.name,
          fileSize: file.size,
        });
        throw error;
      }
    },
    [performMediaUploadJob, refreshPendingMediaUploads, userId]
  );

  useEffect(() => {
    let cancelled = false;
    void listPendingMediaUploadJobs(userId).then((jobs) => {
      if (!cancelled) {
        setPendingMediaUploads(jobs);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!isOnline || !sessionToken) return;
    let cancelled = false;

    const resumeUploads = async () => {
      const jobs = await listPendingMediaUploadJobs(userId);
      if (cancelled) return;
      setPendingMediaUploads(jobs);
      const resumableJobs = jobs
        .filter(
          (job) =>
            job.status === "failed" ||
            job.status === "queued" ||
            job.status === "uploading" ||
            job.status === "processing"
        )
        .slice(0, 2);

      for (const job of resumableJobs) {
        if (cancelled) return;
        try {
          const asset = await performMediaUploadJob(
            job,
            job.purpose === "message" && job.chatId === selectedChatId
              ? onResumeProgress
              : undefined
          );
          if (
            !cancelled &&
            job.purpose === "message" &&
            job.chatId === selectedChatId &&
            !attachmentStorageId
          ) {
            onResumedMessageUpload?.(job, asset);
          }
        } catch {
          // The upload job stays in IndexedDB with its latest error for the next retry.
        }
      }

      if (!cancelled) {
        setPendingMediaUploads(await listPendingMediaUploadJobs(userId));
      }
    };

    void resumeUploads();
    let interval: number | null = null;
    const startPolling = () => {
      if (document.visibilityState === "visible" && interval === null) {
        interval = window.setInterval(() => {
          void resumeUploads();
        }, 30000);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void resumeUploads();
        startPolling();
      } else if (interval !== null) {
        window.clearInterval(interval);
        interval = null;
      }
    };
    startPolling();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      cancelled = true;
      if (interval !== null) window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    attachmentStorageId,
    isOnline,
    onResumeProgress,
    onResumedMessageUpload,
    performMediaUploadJob,
    selectedChatId,
    sessionToken,
    userId,
  ]);

  return {
    pendingMediaUploads,
    refreshPendingMediaUploads,
    performMediaUploadJob,
    uploadFileToSupabaseStorage,
  };
}
