import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignCenter,
  Camera,
  Check,
  Crop,
  Eraser,
  ImagePlus,
  Music2,
  PenLine,
  Search,
  Send,
  SmilePlus,
  Sparkles,
  Type,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Rnd } from "react-rnd";
import type {
  StoryEraserStroke,
  StoryFilterName,
  StoryLayout,
  StoryMusicTrack,
  StoryStickerOverlay,
  StoryStroke,
  StoryTextOverlay,
  UserProfile,
} from "../lib/appTypes";
import { cn } from "../utils/cn";
import StoryRenderer from "./StoryRenderer";

const FILTERS: Array<{ id: StoryFilterName; label: string }> = [
  { id: "none", label: "Original" },
  { id: "soft-glow", label: "Glow" },
  { id: "mono-noir", label: "Mono" },
  { id: "sunset-pop", label: "Warm" },
  { id: "frosted", label: "Ice" },
  { id: "vintage", label: "Film" },
  { id: "glitch", label: "Glitch" },
  { id: "chromatic", label: "Prism" },
  { id: "cyberpunk", label: "Neon" },
];

const FONT_STYLES: StoryTextOverlay["fontStyle"][] = ["classic", "modern", "neon", "typewriter"];
const OVERLAY_COLORS = ["#ffffff", "#111827", "#ffd54f", "#ff7a59", "#e50914", "#00a884", "#76e4f7", "#8b5cf6"];
const BACKGROUND_SWATCHES = [
  "transparent",
  "rgba(0,0,0,0.58)",
  "rgba(255,255,255,0.9)",
  "rgba(229,9,20,0.78)",
  "rgba(0,168,132,0.78)",
];

const STICKER_OPTIONS = [
  { id: "spark", emoji: String.fromCodePoint(0x2728) },
  { id: "fire", emoji: String.fromCodePoint(0x1f525) },
  { id: "music", emoji: String.fromCodePoint(0x1f3a7) },
  { id: "night", emoji: String.fromCodePoint(0x1f319) },
  { id: "glow", emoji: String.fromCodePoint(0x1f4ab) },
  { id: "love", emoji: String.fromCodePoint(0x1f496) },
  { id: "together", emoji: String.fromCodePoint(0x1faf6) },
  { id: "cinema", emoji: String.fromCodePoint(0x1f3ac) },
  { id: "fun", emoji: String.fromCodePoint(0x1f602) },
  { id: "soft", emoji: String.fromCodePoint(0x1f97a) },
  { id: "party", emoji: String.fromCodePoint(0x1f389) },
  { id: "bold", emoji: String.fromCodePoint(0x1f4af) },
  { id: "star", emoji: String.fromCodePoint(0x2b50) },
  { id: "zap", emoji: String.fromCodePoint(0x26a1) },
  { id: "camera", emoji: String.fromCodePoint(0x1f4f8) },
  { id: "heart", emoji: String.fromCodePoint(0x2764, 0xfe0f) },
];

const FALLBACK_TRACKS: StoryMusicTrack[] = [
  {
    id: "jfKfPfyJRdk",
    title: "Night Drive",
    artist: "Trending Pulse",
    thumbnailUrl: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg",
    youtubeUrl: "https://www.youtube.com/watch?v=jfKfPfyJRdk",
    startSeconds: 12,
    endSeconds: 27,
  },
  {
    id: "DWcJFNfaw9c",
    title: "Soft Focus",
    artist: "Studio Loop",
    thumbnailUrl: "https://i.ytimg.com/vi/DWcJFNfaw9c/hqdefault.jpg",
    youtubeUrl: "https://www.youtube.com/watch?v=DWcJFNfaw9c",
    startSeconds: 8,
    endSeconds: 23,
  },
];

const TEXT_BACKGROUNDS = [
  ["#fd5e53", "#f9cb28"],
  ["#7c3aed", "#06b6d4"],
  ["#111827", "#ec4899"],
  ["#0f766e", "#84cc16"],
];

type YouTubeItem = {
  id?: string | { videoId?: string };
  snippet?: {
    title?: string;
    channelTitle?: string;
    thumbnails?: {
      medium?: { url?: string };
      high?: { url?: string };
      default?: { url?: string };
    };
  };
};

type StatusComposerProps = {
  mediaUrl: string;
  mediaType: "image" | "video";
  mediaFileName: string;
  caption: string;
  onCaptionChange: (value: string) => void;
  onMediaUrlChange: (value: string) => void;
  onSelectMediaFile: (file: File) => void;
  onMediaTypeChange: (value: "image" | "video") => void;
  onPublish: (layout: StoryLayout) => void;
  onDiscard: () => void;
  audienceMode: "contacts" | "selected" | "excluded";
  audienceUserIds: string[];
  audienceCandidates: UserProfile[];
  onAudienceModeChange: (mode: "contacts" | "selected" | "excluded") => void;
  onAudienceUserIdsChange: (ids: string[]) => void;
  isPublishing: boolean;
  isUploadingMedia: boolean;
  uploadProgress?: number;
  uploadStatus?: string;
  uploadError?: string;
};

type ComposerMode = "text" | "draw" | "stickers" | "music" | "filters" | "audience" | null;

function createDefaultLayout(): StoryLayout {
  return {
    filter: "none",
    texts: [],
    stickers: [],
    strokes: [],
    eraserStrokes: [],
    videoMuted: false,
    music: null,
  };
}

function randomId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function getYoutubeId(item: YouTubeItem) {
  if (typeof item.id === "string") return item.id;
  return item.id?.videoId ?? "";
}

function makeTextStoryBackground(colors: string[]) {
  const [start, end] = colors;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${start}"/><stop offset="1" stop-color="${end}"/></linearGradient><radialGradient id="r" cx="35%" cy="20%" r="65%"><stop offset="0" stop-color="#ffffff" stop-opacity=".28"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs><rect width="1080" height="1920" fill="url(#g)"/><rect width="1080" height="1920" fill="url(#r)"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

async function loadMusic(query?: string, signal?: AbortSignal) {
  const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY;
  if (!apiKey) return FALLBACK_TRACKS;

  const url = query?.trim()
    ? new URL("https://www.googleapis.com/youtube/v3/search")
    : new URL("https://www.googleapis.com/youtube/v3/videos");

  url.searchParams.set("part", "snippet");
  url.searchParams.set("maxResults", "8");
  url.searchParams.set("videoCategoryId", "10");
  if (query?.trim()) {
    url.searchParams.set("q", query.trim());
    url.searchParams.set("type", "video");
  } else {
    url.searchParams.set("chart", "mostPopular");
  }
  url.searchParams.set("key", apiKey);

  try {
    const response = await fetch(url.toString(), { signal });
    if (!response.ok) throw new Error("Music lookup failed");
    const payload = (await response.json()) as { items?: YouTubeItem[] };
    const tracks = (payload.items ?? [])
      .map((item) => {
        const id = getYoutubeId(item);
        if (!id) return null;
        return {
          id,
          title: item.snippet?.title || "Track",
          artist: item.snippet?.channelTitle || "Trending",
          thumbnailUrl:
            item.snippet?.thumbnails?.high?.url ||
            item.snippet?.thumbnails?.medium?.url ||
            item.snippet?.thumbnails?.default?.url ||
            "",
          youtubeUrl: `https://www.youtube.com/watch?v=${id}`,
          startSeconds: 15,
          endSeconds: 30,
        };
      })
      .filter((track): track is StoryMusicTrack => Boolean(track));
    return tracks.length > 0 ? tracks : FALLBACK_TRACKS;
  } catch {
    return FALLBACK_TRACKS;
  }
}

function drawStrokePreview(
  canvas: HTMLCanvasElement,
  strokes: StoryStroke[],
  eraserStrokes: StoryEraserStroke[]
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(bounds.width * pixelRatio));
  canvas.height = Math.max(1, Math.round(bounds.height * pixelRatio));
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.clearRect(0, 0, bounds.width, bounds.height);

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;
    context.beginPath();
    context.globalCompositeOperation = "source-over";
    context.strokeStyle = stroke.color;
    context.fillStyle = stroke.color;
    context.shadowColor = stroke.color;
    context.shadowBlur = 8;
    context.lineWidth = stroke.width;
    context.lineCap = "round";
    context.lineJoin = "round";
    if (stroke.points.length === 1) {
      context.arc(
        stroke.points[0].x * bounds.width,
        stroke.points[0].y * bounds.height,
        stroke.width / 2,
        0,
        Math.PI * 2
      );
      context.fill();
    } else {
      context.moveTo(stroke.points[0].x * bounds.width, stroke.points[0].y * bounds.height);
      for (const point of stroke.points.slice(1)) {
        context.lineTo(point.x * bounds.width, point.y * bounds.height);
      }
      context.stroke();
    }
  }

  context.globalCompositeOperation = "destination-out";
  context.shadowBlur = 0;
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const eraserStroke of eraserStrokes) {
    if (eraserStroke.points.length === 0) continue;
    context.beginPath();
    context.lineWidth = eraserStroke.width;
    if (eraserStroke.points.length === 1) {
      context.arc(
        eraserStroke.points[0].x * bounds.width,
        eraserStroke.points[0].y * bounds.height,
        eraserStroke.width / 2,
        0,
        Math.PI * 2
      );
      context.fill();
    } else {
      context.moveTo(eraserStroke.points[0].x * bounds.width, eraserStroke.points[0].y * bounds.height);
      for (const point of eraserStroke.points.slice(1)) {
        context.lineTo(point.x * bounds.width, point.y * bounds.height);
      }
      context.stroke();
    }
  }
  context.globalCompositeOperation = "source-over";
}

function clamp(value: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

function isMeaningfulPoint(previous: { x: number; y: number } | null, next: { x: number; y: number }) {
  if (!previous) return true;
  const dx = next.x - previous.x;
  const dy = next.y - previous.y;
  return dx * dx + dy * dy >= 0.000004;
}

function upsertById<T extends { id: string }>(items: T[], item: T) {
  const index = items.findIndex((current) => current.id === item.id);
  if (index < 0) return [...items, item];
  const next = [...items];
  next[index] = item;
  return next;
}

export default function StatusComposer({
  mediaUrl,
  mediaType,
  mediaFileName,
  caption,
  onCaptionChange,
  onMediaUrlChange,
  onSelectMediaFile,
  onMediaTypeChange,
  onPublish,
  onDiscard,
  audienceMode,
  audienceUserIds,
  audienceCandidates,
  onAudienceModeChange,
  onAudienceUserIdsChange,
  isPublishing,
  isUploadingMedia,
  uploadProgress = 0,
  uploadStatus,
  uploadError,
}: StatusComposerProps) {
  const [layout, setLayout] = useState<StoryLayout>(() => createDefaultLayout());
  const [activeMode, setActiveMode] = useState<ComposerMode>(null);
  const [textDraft, setTextDraft] = useState("");
  const [fontIndex, setFontIndex] = useState(1);
  const [selectedOverlayColor, setSelectedOverlayColor] = useState(OVERLAY_COLORS[0]);
  const [selectedOverlayBackground, setSelectedOverlayBackground] = useState(BACKGROUND_SWATCHES[0]);
  const [strokeWidth, setStrokeWidth] = useState(6);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isErasing, setIsErasing] = useState(false);
  const [musicQuery, setMusicQuery] = useState("");
  const [isSearchingMusic, setIsSearchingMusic] = useState(false);
  const [musicTracks, setMusicTracks] = useState<StoryMusicTrack[]>(FALLBACK_TRACKS);
  const [editingTrack, setEditingTrack] = useState<StoryMusicTrack | null>(null);
  const [stageBounds, setStageBounds] = useState({ width: 1, height: 1 });

  const drawingStrokeRef = useRef<StoryStroke | null>(null);
  const eraserStrokeRef = useRef<StoryEraserStroke | null>(null);
  const drawingToolRef = useRef<"pen" | "eraser">("pen");
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const storyPreview = useMemo(
    () => ({
      mediaType,
      mediaUrl,
      caption,
      layout,
    }),
    [caption, layout, mediaType, mediaUrl]
  );

  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    const originalOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.overscrollBehavior = originalOverscroll;
    };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const updateBounds = () => {
      setStageBounds({
        width: Math.max(1, stage.clientWidth),
        height: Math.max(1, stage.clientHeight),
      });
    };

    updateBounds();
    const observer = new ResizeObserver(updateBounds);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [mediaUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const repaint = () => drawStrokePreview(canvas, layout.strokes, layout.eraserStrokes);
    repaint();
    window.addEventListener("resize", repaint);
    return () => window.removeEventListener("resize", repaint);
  }, [layout.eraserStrokes, layout.strokes]);

  useEffect(() => {
    if (activeMode !== "music") return;
    setIsSearchingMusic(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadMusic(musicQuery, controller.signal)
        .then((tracks) => {
          setMusicTracks(tracks);
          setIsSearchingMusic(false);
        })
        .catch((error) => {
          if ((error as { name?: string })?.name !== "AbortError") {
            setIsSearchingMusic(false);
          }
        });
    }, 360);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeMode, musicQuery]);

  const toggleAudienceUser = (userId: string) => {
    onAudienceUserIdsChange(
      audienceUserIds.includes(userId)
        ? audienceUserIds.filter((id) => id !== userId)
        : [...audienceUserIds, userId]
    );
  };

  const handleMediaFile = (file: File) => {
    onMediaTypeChange(file.type.startsWith("video/") ? "video" : "image");
    onSelectMediaFile(file);
  };

  const startTextStory = (colors: string[]) => {
    onMediaTypeChange("image");
    onMediaUrlChange(makeTextStoryBackground(colors));
    setLayout({
      ...createDefaultLayout(),
      texts: [
        {
          id: randomId("text"),
          text: "Your moment",
          x: 0.13,
          y: 0.42,
          width: 0.74,
          rotation: 0,
          color: "#ffffff",
          background: "transparent",
          fontStyle: "modern",
        },
      ],
    });
    setActiveMode("text");
    setTextDraft("");
  };

  const updateText = (textId: string, patch: Partial<StoryTextOverlay>) => {
    setLayout((current) => ({
      ...current,
      texts: current.texts.map((item) => (item.id === textId ? { ...item, ...patch } : item)),
    }));
  };

  const updateSticker = (stickerId: string, patch: Partial<StoryStickerOverlay>) => {
    setLayout((current) => ({
      ...current,
      stickers: current.stickers.map((item) => (item.id === stickerId ? { ...item, ...patch } : item)),
    }));
  };

  const addTextOverlay = () => {
    if (!textDraft.trim()) {
      setActiveMode(null);
      return;
    }
    setLayout((current) => ({
      ...current,
      texts: [
        ...current.texts,
        {
          id: randomId("text"),
          text: textDraft.trim(),
          x: 0.12,
          y: 0.4,
          width: 0.76,
          rotation: 0,
          color: selectedOverlayColor,
          background: selectedOverlayBackground,
          fontStyle: FONT_STYLES[fontIndex],
        },
      ],
    }));
    setTextDraft("");
    setActiveMode(null);
  };

  const getStagePoint = (event: React.PointerEvent<HTMLElement>) => {
    const bounds = stageRef.current?.getBoundingClientRect();
    if (!bounds) return null;
    return {
      x: clamp((event.clientX - bounds.left) / bounds.width),
      y: clamp((event.clientY - bounds.top) / bounds.height),
    };
  };

  const drawLiveSegment = (
    start: { x: number; y: number } | null,
    end: { x: number; y: number },
    width: number,
    erasing: boolean
  ) => {
    const canvas = canvasRef.current;
    const bounds = canvas?.getBoundingClientRect();
    const context = canvas?.getContext("2d");
    if (!canvas || !bounds || !context || bounds.width <= 0 || bounds.height <= 0) return;
    const pixelRatio = window.devicePixelRatio || 1;
    context.save();
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.globalCompositeOperation = erasing ? "destination-out" : "source-over";
    context.strokeStyle = erasing ? "rgba(0,0,0,1)" : selectedOverlayColor;
    context.fillStyle = erasing ? "rgba(0,0,0,1)" : selectedOverlayColor;
    context.shadowColor = erasing ? "transparent" : selectedOverlayColor;
    context.shadowBlur = erasing ? 0 : 8;
    context.lineWidth = width;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    if (!start) {
      context.arc(end.x * bounds.width, end.y * bounds.height, width / 2, 0, Math.PI * 2);
      context.fill();
    } else {
      context.moveTo(start.x * bounds.width, start.y * bounds.height);
      context.lineTo(end.x * bounds.width, end.y * bounds.height);
      context.stroke();
    }
    context.restore();
  };

  const appendEraserPoint = (point: { x: number; y: number }) => {
    const existing = eraserStrokeRef.current;
    if (!existing) {
      const eraserStroke: StoryEraserStroke = {
        id: randomId("eraser"),
        width: Math.max(24, strokeWidth * 3),
        points: [point],
      };
      eraserStrokeRef.current = eraserStroke;
      return;
    }
    const nextEraserStroke: StoryEraserStroke = {
      ...existing,
      points: [...existing.points, point],
    };
    eraserStrokeRef.current = nextEraserStroke;
  };

  const beginStroke = (event: React.PointerEvent<HTMLElement>) => {
    if (activeMode !== "draw" || !stageRef.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = getStagePoint(event);
    if (!point) return;
    const erasing = drawingToolRef.current === "eraser";
    if (erasing) {
      drawingStrokeRef.current = null;
      appendEraserPoint(point);
      drawLiveSegment(null, point, Math.max(24, strokeWidth * 3), true);
      setIsDrawing(true);
      return;
    }
    eraserStrokeRef.current = null;
    const stroke: StoryStroke = {
      id: randomId("stroke"),
      color: selectedOverlayColor,
      width: strokeWidth,
      points: [point],
    };
    drawingStrokeRef.current = stroke;
    setLayout((current) => ({ ...current, strokes: [...current.strokes, stroke] }));
    drawLiveSegment(null, point, strokeWidth, false);
    setIsDrawing(true);
  };

  const moveStroke = (event: React.PointerEvent<HTMLElement>) => {
    if (!isDrawing || !stageRef.current) return;
    event.preventDefault();
    const point = getStagePoint(event);
    if (!point) return;
    const erasing = drawingToolRef.current === "eraser";
    if (erasing) {
      const previousPoint = eraserStrokeRef.current?.points.at(-1) ?? null;
      if (!isMeaningfulPoint(previousPoint, point)) return;
      appendEraserPoint(point);
      drawLiveSegment(previousPoint, point, Math.max(24, strokeWidth * 3), true);
      return;
    }
    if (!drawingStrokeRef.current) return;
    const previousPoint = drawingStrokeRef.current.points.at(-1) ?? null;
    if (!isMeaningfulPoint(previousPoint, point)) return;
    drawingStrokeRef.current = {
      ...drawingStrokeRef.current,
      points: [...drawingStrokeRef.current.points, point],
    };
    if (previousPoint) drawLiveSegment(previousPoint, point, strokeWidth, false);
  };

  const finishStroke = () => {
    const completedStroke = drawingStrokeRef.current;
    const completedEraserStroke = eraserStrokeRef.current;
    if (completedStroke || completedEraserStroke) {
      setLayout((current) => ({
        ...current,
        strokes: completedStroke
          ? upsertById(current.strokes, completedStroke)
          : current.strokes,
        eraserStrokes: completedEraserStroke
          ? upsertById(current.eraserStrokes, completedEraserStroke)
          : current.eraserStrokes,
      }));
    }
    drawingStrokeRef.current = null;
    eraserStrokeRef.current = null;
    setIsDrawing(false);
  };

  const closePanel = () => {
    setActiveMode(null);
    drawingToolRef.current = "pen";
    setIsErasing(false);
    drawingStrokeRef.current = null;
    eraserStrokeRef.current = null;
    setIsDrawing(false);
    setEditingTrack(null);
  };

  const publishDisabled = isPublishing || isUploadingMedia || !mediaUrl.trim();

  if (!mediaUrl) {
    return (
      <div className="convo-status-composer relative flex h-full min-h-[34rem] w-full flex-col overflow-hidden bg-app text-app">
        <button
          type="button"
          onClick={onDiscard}
          className="absolute left-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-app bg-panel-soft text-app-muted transition hover:text-app"
          aria-label="Close story studio"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex flex-1 flex-col justify-center gap-5 px-5 py-10">
          <div className="mx-auto grid h-24 w-24 place-items-center border border-app bg-panel-strong shadow-[0_18px_46px_rgba(0,0,0,0.18)]">
            <Sparkles className="h-9 w-9 text-[var(--app-cyan)]" />
          </div>
          <div className="text-center">
            <h2 className="font-display text-xl font-semibold text-app">Story studio</h2>
            <p className="mt-1 text-xs text-app-muted">Camera, gallery, text</p>
          </div>

          <div className="mx-auto grid w-full max-w-xs gap-2">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={isUploadingMedia}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--app-cyan)] px-4 text-sm font-semibold text-primary-foreground shadow-[0_16px_34px_rgba(6,182,212,0.24)] transition active:scale-95 disabled:opacity-50"
            >
              <Camera className="h-5 w-5" />
              Camera
            </button>
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              disabled={isUploadingMedia}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-app bg-panel-soft px-4 text-sm font-semibold text-app transition hover:bg-[var(--app-panel)] disabled:opacity-50"
            >
              <ImagePlus className="h-5 w-5" />
              Gallery
            </button>
          </div>

          <div className="mx-auto grid w-full max-w-xs grid-cols-4 gap-2">
            {TEXT_BACKGROUNDS.map((colors) => (
              <button
                key={colors.join("-")}
                type="button"
                onClick={() => startTextStory(colors)}
                disabled={isUploadingMedia}
                className="h-14 border border-border shadow-[0_12px_30px_rgba(0,0,0,0.18)] transition hover:-translate-y-0.5 disabled:opacity-50"
                style={{ background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})` }}
                aria-label="Start text story"
              />
            ))}
          </div>

          {isUploadingMedia ? (
            <div className="mx-auto w-full max-w-xs">
              <div className="h-1.5 overflow-hidden rounded-full bg-panel-soft">
                <div
                  className="h-full rounded-full bg-[var(--app-cyan)] transition-[transform,opacity]"
                  style={{ width: `${Math.max(6, Math.min(100, uploadProgress))}%` }}
                />
              </div>
              <p className="mt-2 text-center text-xs text-app-muted">
                {uploadStatus === "retrying" ? "Retrying" : `Uploading ${Math.round(uploadProgress)}%`}
              </p>
            </div>
          ) : uploadError ? (
            <p className="mx-auto max-w-xs text-center text-sm text-[var(--app-accent)]">{uploadError}</p>
          ) : null}
        </div>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*,video/*"
          capture="environment"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) handleMediaFile(file);
            event.target.value = "";
          }}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) handleMediaFile(file);
            event.target.value = "";
          }}
        />
      </div>
    );
  }

  return (
    <div className="convo-status-composer convo-status-composer-active relative flex h-full w-full flex-col overflow-hidden bg-background text-foreground">
      <div
        ref={stageRef}
        className={cn(
          "absolute inset-0 z-0 touch-none bg-background",
          activeMode === "draw" && "z-20 cursor-crosshair"
        )}
      >
        <StoryRenderer
          story={storyPreview}
          className="h-full w-full !rounded-none bg-background"
          showInteractiveOverlays={false}
        />
        <canvas
          ref={canvasRef}
          className={cn(
            "absolute inset-0 z-30 h-full w-full touch-none",
            activeMode === "draw" ? "pointer-events-auto" : "pointer-events-none",
            activeMode === "draw" && (isErasing ? "cursor-cell" : "cursor-crosshair")
          )}
          aria-label={isErasing ? "Pixel eraser surface" : "Drawing surface"}
          onPointerDown={activeMode === "draw" ? beginStroke : undefined}
          onPointerMove={activeMode === "draw" ? moveStroke : undefined}
          onPointerUp={activeMode === "draw" ? finishStroke : undefined}
          onPointerCancel={activeMode === "draw" ? finishStroke : undefined}
          onPointerLeave={activeMode === "draw" ? finishStroke : undefined}
          onContextMenu={(event) => event.preventDefault()}
        />

        {layout.texts.map((text) => (
          <Rnd
            key={text.id}
            bounds="parent"
            size={{ width: text.width * stageBounds.width, height: "auto" }}
            position={{ x: text.x * stageBounds.width, y: text.y * stageBounds.height }}
            onDragStop={(_, data) => {
              updateText(text.id, {
                x: clamp(data.x / stageBounds.width),
                y: clamp(data.y / stageBounds.height),
              });
            }}
            onResizeStop={(_, __, ref, ___, position) => {
              updateText(text.id, {
                width: clamp(ref.offsetWidth / stageBounds.width, 0.18, 0.94),
                x: clamp(position.x / stageBounds.width),
                y: clamp(position.y / stageBounds.height),
              });
            }}
            enableResizing={{ bottomRight: true, right: true }}
            disableDragging={activeMode !== null}
            className={cn("z-20 group", activeMode !== null && "pointer-events-none")}
          >
            {activeMode === null ? (
              <button
                type="button"
                onClick={() =>
                  setLayout((current) => ({
                    ...current,
                    texts: current.texts.filter((item) => item.id !== text.id),
                  }))
                }
                className="absolute -right-3 -top-3 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-background/85 text-foreground opacity-0 transition-opacity group-hover:opacity-100"
                aria-label="Remove text"
              >
                <X className="h-3 w-3" />
              </button>
            ) : null}
            <div
              className={cn(
                "min-w-[7.5rem] px-4 py-2 text-center text-xl font-semibold leading-tight shadow-[0_18px_32px_rgba(0,0,0,0.24)]",
                text.fontStyle === "classic" && "font-serif tracking-tight",
                text.fontStyle === "modern" && "font-display uppercase",
                text.fontStyle === "neon" && "font-display drop-shadow-[0_0_18px_rgba(255,255,255,0.8)]",
                text.fontStyle === "typewriter" && "font-mono"
              )}
              style={{ color: text.color, background: text.background, transform: `rotate(${text.rotation}deg)` }}
            >
              {text.text}
            </div>
          </Rnd>
        ))}

        {layout.stickers.map((sticker) => (
          <Rnd
            key={sticker.id}
            bounds="parent"
            size={{ width: sticker.size, height: sticker.size }}
            position={{ x: sticker.x * stageBounds.width, y: sticker.y * stageBounds.height }}
            onDragStop={(_, data) => {
              updateSticker(sticker.id, {
                x: clamp(data.x / stageBounds.width),
                y: clamp(data.y / stageBounds.height),
              });
            }}
            onResizeStop={(_, __, ref, ___, position) => {
              updateSticker(sticker.id, {
                size: Math.max(44, Math.min(220, ref.offsetWidth)),
                x: clamp(position.x / stageBounds.width),
                y: clamp(position.y / stageBounds.height),
              });
            }}
            enableResizing={{ bottomRight: true }}
            disableDragging={activeMode !== null}
            className={cn("z-20 group", activeMode !== null && "pointer-events-none")}
          >
            {activeMode === null ? (
              <button
                type="button"
                onClick={() =>
                  setLayout((current) => ({
                    ...current,
                    stickers: current.stickers.filter((item) => item.id !== sticker.id),
                  }))
                }
                className="absolute -right-2 -top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-background/85 text-foreground opacity-0 transition-opacity group-hover:opacity-100"
                aria-label="Remove sticker"
              >
                <X className="h-3 w-3" />
              </button>
            ) : null}
            <div className="flex h-full w-full items-center justify-center select-none drop-shadow-[0_10px_18px_rgba(0,0,0,0.36)]">
              <span style={{ fontSize: sticker.size * 0.72, transform: `rotate(${sticker.rotation}deg)` }}>
                {sticker.emoji}
              </span>
            </div>
          </Rnd>
        ))}
      </div>

      {activeMode === null ? (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-50 flex items-center justify-between bg-gradient-to-b from-black/72 to-transparent p-4 safe-top">
            <button
              type="button"
              onClick={onDiscard}
              className="pointer-events-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-background/85 text-foreground transition hover:bg-background/85"
              aria-label="Close story studio"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="pointer-events-auto max-w-[50%] truncate rounded-full bg-background/85 px-3 py-1 text-xs font-medium text-foreground">
              {mediaFileName || "Story"}
            </div>
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="pointer-events-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-background/85 text-foreground transition hover:bg-background/85"
              aria-label="Replace media"
              title="Replace"
            >
              <Upload className="h-5 w-5" />
            </button>
          </div>

          <div className="absolute right-3 top-1/2 z-50 flex -translate-y-1/2 flex-col gap-3">
            {[
              { mode: "text" as const, icon: Type, label: "Text" },
              { mode: "stickers" as const, icon: SmilePlus, label: "Sticker" },
              { mode: "draw" as const, icon: PenLine, label: "Draw" },
              { mode: "filters" as const, icon: Crop, label: "Filter" },
              { mode: "music" as const, icon: Music2, label: "Music" },
            ].map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.mode}
                  type="button"
                  onClick={() => {
                    if (tool.mode === "draw") {
                      drawingToolRef.current = "pen";
                      setIsErasing(false);
                    }
                    setActiveMode(tool.mode);
                  }}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-background/85 text-foreground shadow-[0_12px_28px_rgba(0,0,0,0.24)] transition hover:scale-105 hover:bg-background/85"
                  aria-label={tool.label}
                  title={tool.label}
                >
                  <Icon className="h-5 w-5" />
                </button>
              );
            })}
            {mediaType === "video" ? (
              <button
                type="button"
                onClick={() => setLayout((current) => ({ ...current, videoMuted: !current.videoMuted }))}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-background/85 text-foreground shadow-[0_12px_28px_rgba(0,0,0,0.24)] transition hover:scale-105 hover:bg-background/85"
                aria-label={layout.videoMuted ? "Unmute video" : "Mute video"}
                title={layout.videoMuted ? "Unmute" : "Mute"}
              >
                {layout.videoMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
            ) : null}
          </div>

          <div className="absolute inset-x-0 bottom-0 z-40 bg-gradient-to-t from-black/82 via-black/48 to-transparent p-4 pt-24 safe-bottom">
            {layout.music ? (
              <div className="mx-auto mb-3 flex max-w-[18rem] items-center justify-between rounded-full bg-background/85 px-3 py-2 text-foreground shadow-[0_12px_30px_rgba(0,0,0,0.24)]">
                <div className="flex min-w-0 items-center gap-2">
                  <Music2 className="h-4 w-4 shrink-0 text-[var(--app-cyan)]" />
                  <span className="truncate text-xs font-semibold">{layout.music.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLayout((current) => ({ ...current, music: null }))}
                  className="ml-3 text-foreground transition hover:text-white"
                  aria-label="Remove music"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : null}

            {isUploadingMedia ? (
              <div className="mx-auto mb-3 w-full max-w-xs">
                <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full bg-[var(--app-cyan)] transition-[transform,opacity]"
                    style={{ width: `${Math.max(6, Math.min(100, uploadProgress))}%` }}
                  />
                </div>
              </div>
            ) : null}

            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => setActiveMode("audience")}
                className="h-12 shrink-0 rounded-full bg-surface px-3 text-xs font-semibold text-foreground transition hover:bg-surface"
              >
                {audienceMode === "contacts" ? "Contacts" : audienceMode === "selected" ? "Only" : "Except"}
              </button>
              <textarea
                value={caption}
                onChange={(event) => onCaptionChange(event.target.value)}
                placeholder="Caption"
                rows={1}
                className="max-h-24 min-h-12 flex-1 resize-none rounded-[1.25rem] border border-border bg-surface px-4 py-3 text-sm text-foreground outline-none placeholder:text-foreground"
                onInput={(event) => {
                  const target = event.target as HTMLTextAreaElement;
                  target.style.height = "auto";
                  target.style.height = `${target.scrollHeight}px`;
                }}
              />
              <button
                type="button"
                onClick={() => onPublish(layout)}
                disabled={publishDisabled}
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--app-cyan)] text-primary-foreground shadow-[0_14px_30px_rgba(6,182,212,0.24)] transition active:scale-95 disabled:opacity-50"
                aria-label="Publish story"
              >
                <Send className="ml-0.5 h-5 w-5" />
              </button>
            </div>
          </div>
        </>
      ) : null}

      {activeMode === "draw" ? (
        <>
          <div className="absolute inset-x-0 top-0 z-50 flex items-center justify-between p-4 safe-top">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setLayout((current) =>
                    isErasing
                      ? { ...current, eraserStrokes: current.eraserStrokes.slice(0, -1) }
                      : { ...current, strokes: current.strokes.slice(0, -1) }
                  )
                }
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-background/85 text-foreground"
                aria-label={isErasing ? "Undo erase" : "Undo stroke"}
                title={isErasing ? "Undo erase" : "Undo stroke"}
              >
                <Undo2 className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  drawingToolRef.current = "pen";
                  setIsErasing(false);
                }}
                className={cn(
                  "inline-flex h-10 w-10 items-center justify-center rounded-full transition",
                  !isErasing ? "bg-surface text-black" : "bg-background/85 text-foreground"
                )}
                aria-label="Use pen"
                title="Pen"
              >
                <PenLine className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextIsErasing = drawingToolRef.current !== "eraser";
                  drawingToolRef.current = nextIsErasing ? "eraser" : "pen";
                  setIsErasing(nextIsErasing);
                }}
                className={cn(
                  "inline-flex h-10 w-10 items-center justify-center rounded-full transition",
                  isErasing ? "bg-surface text-black" : "bg-background/85 text-foreground"
                )}
                aria-label={isErasing ? "Disable eraser" : "Enable eraser"}
                title={isErasing ? "Disable eraser" : "Eraser"}
              >
                <Eraser className="h-5 w-5" />
              </button>
            </div>
            <button
              type="button"
              onClick={closePanel}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-surface px-4 text-sm font-bold text-black shadow-[0_12px_30px_rgba(0,0,0,0.18)]"
            >
              <Check className="h-4 w-4" />
              Done
            </button>
          </div>
          <div className="absolute inset-x-0 bottom-0 z-50 flex flex-col items-center gap-4 bg-gradient-to-t from-black/76 to-transparent p-4 safe-bottom">
            <input
              type="range"
              min={2}
              max={24}
              value={strokeWidth}
              onChange={(event) => setStrokeWidth(Number(event.target.value))}
              className="w-48 accent-white"
              aria-label="Brush size"
            />
            <div className="no-scrollbar flex max-w-full gap-3 overflow-x-auto px-4">
              {OVERLAY_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedOverlayColor(color)}
                  className={cn(
                    "h-9 w-9 shrink-0 rounded-full border-[3px] shadow-sm transition-transform",
                    selectedOverlayColor === color ? "scale-110 border-border" : "border-transparent"
                  )}
                  style={{ backgroundColor: color }}
                  aria-label="Brush color"
                />
              ))}
            </div>
          </div>
        </>
      ) : null}

      {activeMode === "text" ? (
        <div className="absolute inset-0 z-50 flex flex-col bg-background/85 text-foreground">
          <div className="flex items-center justify-between gap-3 p-4 safe-top">
            <button
              type="button"
              onClick={() => setFontIndex((current) => (current + 1) % FONT_STYLES.length)}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold"
            >
              <AlignCenter className="h-4 w-4" />
              {FONT_STYLES[fontIndex]}
            </button>
            <button
              type="button"
              onClick={addTextOverlay}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-surface px-4 text-sm font-bold text-black"
            >
              <Check className="h-4 w-4" />
              Done
            </button>
          </div>

          <div className="flex flex-1 items-center justify-center px-6">
            <textarea
              autoFocus
              value={textDraft}
              onChange={(event) => setTextDraft(event.target.value)}
              placeholder="Type"
              rows={4}
              className={cn(
                "w-full resize-none bg-transparent text-center text-4xl font-semibold leading-tight outline-none placeholder:text-foreground",
                FONT_STYLES[fontIndex] === "classic" && "font-serif",
                FONT_STYLES[fontIndex] === "modern" && "font-display uppercase",
                FONT_STYLES[fontIndex] === "neon" && "font-display drop-shadow-[0_0_16px_rgba(255,255,255,0.8)]",
                FONT_STYLES[fontIndex] === "typewriter" && "font-mono"
              )}
              style={{
                color: selectedOverlayColor,
                textShadow:
                  selectedOverlayColor === "#111827" && selectedOverlayBackground === "transparent"
                    ? "0 0 4px rgba(255,255,255,0.8)"
                    : undefined,
              }}
            />
          </div>

          <div className="space-y-4 p-4 safe-bottom">
            <div className="flex justify-center gap-3">
              {BACKGROUND_SWATCHES.map((background) => (
                <button
                  key={background}
                  type="button"
                  onClick={() => setSelectedOverlayBackground(background)}
                  className={cn(
                    "h-9 w-9 rounded-full border-[3px] shadow-sm transition-transform",
                    selectedOverlayBackground === background ? "scale-110 border-border" : "border-border"
                  )}
                  style={{
                    background:
                      background === "transparent"
                        ? "repeating-linear-gradient(45deg, #111 0, #111 4px, #555 4px, #555 8px)"
                        : background,
                  }}
                  aria-label="Text background"
                />
              ))}
            </div>
            <div className="no-scrollbar flex justify-center gap-3 overflow-x-auto px-4">
              {OVERLAY_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedOverlayColor(color)}
                  className={cn(
                    "h-9 w-9 shrink-0 rounded-full border-[3px] shadow-sm transition-transform",
                    selectedOverlayColor === color ? "scale-110 border-border" : "border-transparent"
                  )}
                  style={{ backgroundColor: color }}
                  aria-label="Text color"
                />
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {activeMode === "stickers" || activeMode === "filters" || activeMode === "music" || activeMode === "audience" ? (
        <div className="absolute inset-x-0 bottom-0 z-50 max-h-[72vh] overflow-hidden border-t border-border bg-background/85 p-4 text-foreground shadow-2xl safe-bottom">
          <div className="mb-4 flex items-center justify-between gap-3">
            <span className="text-sm font-semibold uppercase tracking-[0.18em] text-foreground">
              {activeMode === "music" && editingTrack ? "Trim" : activeMode}
            </span>
            <button
              type="button"
              onClick={closePanel}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface text-foreground transition hover:text-foreground"
              aria-label="Close panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {activeMode === "stickers" ? (
            <div className="no-scrollbar grid max-h-[48vh] grid-cols-4 gap-4 overflow-y-auto pb-3 sm:grid-cols-6">
              {STICKER_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setLayout((current) => ({
                      ...current,
                      stickers: [
                        ...current.stickers,
                        { id: randomId("sticker"), emoji: option.emoji, x: 0.34, y: 0.34, size: 94, rotation: 0 },
                      ],
                    }));
                    closePanel();
                  }}
                  className="flex h-16 items-center justify-center rounded-full bg-surface text-4xl transition hover:scale-105 hover:bg-surface"
                >
                  {option.emoji}
                </button>
              ))}
            </div>
          ) : null}

          {activeMode === "filters" ? (
            <div className="no-scrollbar flex gap-4 overflow-x-auto pb-3">
              {FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setLayout((current) => ({ ...current, filter: filter.id }))}
                  className={cn("shrink-0 text-center text-xs font-semibold transition", layout.filter === filter.id ? "text-white" : "text-foreground")}
                >
                  <div
                    className={cn(
                      "relative mb-2 h-20 w-16 overflow-hidden border-2 bg-surface",
                      layout.filter === filter.id ? "border-border" : "border-border"
                    )}
                  >
                    {mediaType === "image" ? (
                      <img src={mediaUrl} alt="" className="absolute inset-0 h-full w-full object-cover"  loading="lazy" decoding="async"/>
                    ) : (
                      <video src={mediaUrl} className="absolute inset-0 h-full w-full object-cover" muted />
                    )}
                    <div className={cn("absolute inset-0", `story-filter-${filter.id}`)} />
                  </div>
                  {filter.label}
                </button>
              ))}
            </div>
          ) : null}

          {activeMode === "music" && !editingTrack ? (
            <>
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground" />
                <input
                  type="text"
                  value={musicQuery}
                  onChange={(event) => setMusicQuery(event.target.value)}
                  placeholder="Search music"
                  className="h-11 w-full rounded-full border border-border bg-surface pl-10 pr-4 text-sm text-foreground outline-none placeholder:text-foreground"
                />
              </div>
              {isSearchingMusic ? (
                <div className="flex items-center justify-center py-8">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-[var(--app-cyan)]" />
                </div>
              ) : (
                <div className="no-scrollbar max-h-[42vh] space-y-2 overflow-y-auto pb-2">
                  {musicTracks.map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => setEditingTrack(track)}
                      className="flex w-full items-center gap-3 rounded-[1.1rem] bg-surface p-2 text-left transition hover:bg-surface"
                    >
                      <img src={track.thumbnailUrl} alt="" className="h-12 w-12 rounded-xl object-cover"  loading="lazy" decoding="async"/>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{track.title}</span>
                        <span className="block truncate text-xs text-foreground">{track.artist}</span>
                      </span>
                      <Music2 className="h-4 w-4 text-[var(--app-cyan)]" />
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : null}

          {activeMode === "music" && editingTrack ? (
            <div className="space-y-4 pb-2">
              <div className="flex items-center gap-3 rounded-[1.2rem] bg-surface p-3">
                <img src={editingTrack.thumbnailUrl} alt="" className="h-14 w-14 rounded-xl object-cover"  loading="lazy" decoding="async"/>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{editingTrack.title}</p>
                  <p className="truncate text-xs text-foreground">{editingTrack.artist}</p>
                </div>
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between text-xs text-foreground">
                  <span>15 sec</span>
                  <span>
                    {Math.floor(editingTrack.startSeconds / 60)}:
                    {(editingTrack.startSeconds % 60).toString().padStart(2, "0")}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={180}
                  value={editingTrack.startSeconds}
                  onChange={(event) => {
                    const start = Number(event.target.value);
                    setEditingTrack({ ...editingTrack, startSeconds: start, endSeconds: start + 15 });
                  }}
                  className="w-full accent-[var(--app-cyan)]"
                  aria-label="Music start time"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTrack(null)}
                  className="h-11 flex-1 rounded-full bg-surface text-sm font-semibold text-foreground transition hover:bg-surface"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLayout((current) => ({ ...current, music: editingTrack }));
                    closePanel();
                  }}
                  className="h-11 flex-1 rounded-full bg-[var(--app-cyan)] text-sm font-bold text-primary-foreground"
                >
                  Use
                </button>
              </div>
            </div>
          ) : null}

          {activeMode === "audience" ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "contacts", label: "Contacts" },
                  { id: "selected", label: "Only" },
                  { id: "excluded", label: "Except" },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onAudienceModeChange(item.id as "contacts" | "selected" | "excluded")}
                    className={cn(
                      "h-10 rounded-full text-xs font-semibold transition",
                      audienceMode === item.id ? "bg-surface text-black" : "bg-surface text-foreground hover:bg-surface"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {audienceMode !== "contacts" ? (
                <div className="no-scrollbar max-h-[34vh] overflow-y-auto">
                  {audienceCandidates.length === 0 ? (
                    <p className="rounded-[1rem] bg-surface px-3 py-3 text-sm text-foreground">No friends yet.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {audienceCandidates.slice(0, 32).map((candidate) => (
                        <button
                          key={candidate.id}
                          type="button"
                          onClick={() => toggleAudienceUser(candidate.id)}
                          className={cn(
                            "rounded-full border px-3 py-2 text-xs font-medium transition",
                            audienceUserIds.includes(candidate.id)
                              ? "border-[var(--app-cyan)] bg-[var(--app-cyan)]/18 text-[var(--app-cyan)]"
                              : "border-border bg-surface text-foreground"
                          )}
                        >
                          {candidate.displayName || candidate.username || "Friend"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) handleMediaFile(file);
          event.target.value = "";
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*,video/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) handleMediaFile(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}
