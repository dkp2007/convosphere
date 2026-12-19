export type ParsedYouTubeTarget = {
  videoId: string | null;
  playlistId: string | null;
};

function sanitizeId(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function parseYouTubeTarget(value: string): ParsedYouTubeTarget | null {
  try {
    const url = new URL(value);
    const hostname = url.hostname.replace(/^www\./, "").toLowerCase();

    if (hostname === "youtu.be") {
      return {
        videoId: sanitizeId(url.pathname.split("/").filter(Boolean)[0] ?? null),
        playlistId: sanitizeId(url.searchParams.get("list")),
      };
    }

    if (!hostname.endsWith("youtube.com")) {
      return null;
    }

    const parts = url.pathname.split("/").filter(Boolean);
    const firstPart = parts[0] ?? "";

    if (firstPart === "watch") {
      return {
        videoId: sanitizeId(url.searchParams.get("v")),
        playlistId: sanitizeId(url.searchParams.get("list")),
      };
    }

    if (firstPart === "playlist") {
      return {
        videoId: null,
        playlistId: sanitizeId(url.searchParams.get("list")),
      };
    }

    if (["shorts", "embed", "live", "v"].includes(firstPart)) {
      return {
        videoId: sanitizeId(parts[1] ?? null),
        playlistId: sanitizeId(url.searchParams.get("list")),
      };
    }

    return {
      videoId: sanitizeId(url.searchParams.get("v")) ?? sanitizeId(parts[parts.length - 1] ?? null),
      playlistId: sanitizeId(url.searchParams.get("list")),
    };
  } catch {
    return null;
  }
}

export function buildYouTubeShareUrl(target: { kind: "video" | "playlist"; id: string }) {
  const id = target.id.trim();
  if (target.kind === "playlist") {
    return `https://www.youtube.com/playlist?list=${encodeURIComponent(id)}`;
  }
  return `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
}

export function buildYouTubeEmbedUrl(value: string) {
  const target = parseYouTubeTarget(value);
  if (!target) return null;

  if (target.videoId) {
    const embedUrl = new URL(`https://www.youtube.com/embed/${encodeURIComponent(target.videoId)}`);
    if (target.playlistId) {
      embedUrl.searchParams.set("list", target.playlistId);
    }
    return embedUrl.toString();
  }

  if (target.playlistId) {
    const embedUrl = new URL("https://www.youtube.com/embed/videoseries");
    embedUrl.searchParams.set("list", target.playlistId);
    return embedUrl.toString();
  }

  return null;
}
