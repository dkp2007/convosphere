type CompressImageOptions = {
  maxDimension?: number;
  quality?: number;
  minBytesToCompress?: number;
};

const SKIP_MIME_TYPES = new Set(["image/svg+xml", "image/gif"]);

/**
 * Compresses raster images client-side using canvas before upload.
 * Safely returns the original file for SVGs, GIFs, non-images, or if compression fails/increases size.
 */
export async function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<File> {
  const {
    maxDimension = 1600,
    quality = 0.82,
    minBytesToCompress = 120 * 1024,
  } = options;

  if (!file.type.startsWith("image/") || SKIP_MIME_TYPES.has(file.type)) {
    return file;
  }
  if (file.size < minBytesToCompress) {
    return file;
  }
  if (typeof document === "undefined" || typeof createImageBitmap === "undefined") {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const largestEdge = Math.max(bitmap.width, bitmap.height);
    const scale = Math.min(1, maxDimension / Math.max(1, largestEdge));
    const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
    const targetHeight = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      bitmap.close();
      return file;
    }

    context.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    bitmap.close();

    const outputMime = file.type === "image/png" ? "image/webp" : "image/webp";
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, outputMime, quality);
    });

    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    const extension = blob.type === "image/webp" ? "webp" : "jpg";
    return new File([blob], `${baseName}.${extension}`, {
      type: blob.type || outputMime,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}
