type ThumbnailResult = {
  file: File;
  width?: number;
  height?: number;
  durationMs?: number;
};

const MAX_THUMBNAIL_EDGE = 720;

function scaleDimensions(width: number, height: number) {
  const scale = Math.min(1, MAX_THUMBNAIL_EDGE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function canvasToBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.82);
  });
}

async function createImageThumbnail(file: File): Promise<ThumbnailResult | null> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return null;
  const bitmap = await createImageBitmap(file);
  const target = scaleDimensions(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = target.width;
  canvas.height = target.height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(bitmap, 0, 0, target.width, target.height);
  bitmap.close();
  const blob = await canvasToBlob(canvas);
  if (!blob) return null;
  return {
    file: new File([blob], `${file.name || "image"}-thumbnail.jpg`, { type: "image/jpeg" }),
    width: target.width,
    height: target.height,
  };
}

async function createVideoThumbnail(file: File): Promise<ThumbnailResult | null> {
  if (!file.type.startsWith("video/")) return null;
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Could not load video metadata."));
    });

    const seekTo = Math.min(1, Math.max(0, (video.duration || 1) * 0.1));
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
      video.currentTime = seekTo;
    });

    const target = scaleDimensions(video.videoWidth || 640, video.videoHeight || 360);
    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(video, 0, 0, target.width, target.height);
    const blob = await canvasToBlob(canvas);
    if (!blob) return null;
    return {
      file: new File([blob], `${file.name || "video"}-thumbnail.jpg`, { type: "image/jpeg" }),
      width: target.width,
      height: target.height,
      durationMs: Number.isFinite(video.duration) ? Math.round(video.duration * 1000) : undefined,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function createMediaThumbnail(file: File) {
  try {
    if (file.type.startsWith("image/")) {
      return await createImageThumbnail(file);
    }
    if (file.type.startsWith("video/")) {
      return await createVideoThumbnail(file);
    }
    return null;
  } catch {
    return null;
  }
}
