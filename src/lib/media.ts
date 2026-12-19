export const YOUTUBE_SESSION_STORAGE_KEY = "convosphere-youtube-library";

export function normalizeBackendUrl(value?: string) {
  return value?.trim().replace(/\/+$/, "") ?? "";
}

export type TeraBoxUploadResult = {
  success: boolean;
  originalFileName: string;
  storedFileName: string;
  fileSize: number;
  mimeType: string | null;
  teraboxPath: string;
  teraboxFileId: string | null;
  teraboxDirectUrl: string | null;
  teraboxShareUrl: string | null;
  previewUrl: string | null;
  fileUrl: string | null;
};

function getTeraBoxUploadEndpoint() {
  return import.meta.env.VITE_TERABOX_UPLOAD_ENDPOINT?.trim() || "/.netlify/functions/terabox-upload";
}

export async function uploadFileToTeraBox(file: File, folder: string) {
  const formData = new FormData();
  formData.set("file", file, file.name);
  formData.set("folder", folder);

  const response = await fetch(getTeraBoxUploadEndpoint(), {
    method: "POST",
    body: formData,
  });

  const payload = (await response.json().catch(() => null)) as
    | (TeraBoxUploadResult & { error?: string })
    | null;

  if (!response.ok || !payload?.success || !payload.fileUrl) {
    throw new Error(payload?.error || "Upload failed.");
  }

  return payload;
}
