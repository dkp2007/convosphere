import { useEffect, useRef } from "react";
import type { StoryLayout, StoryRecord, StoryTextOverlay } from "../lib/appTypes";
import { cn } from "../utils/cn";

const fontClassMap: Record<StoryTextOverlay["fontStyle"], string> = {
  classic: "font-serif tracking-tight",
  modern: "font-display uppercase tracking-[0.08em]",
  neon: "font-display tracking-[0.06em]",
  typewriter: "font-mono tracking-[0.14em]",
};

function drawStrokes(
  canvas: HTMLCanvasElement,
  layout: StoryLayout | null,
  width: number,
  height: number
) {
  const context = canvas.getContext("2d");
  if (!context) return;

  context.clearRect(0, 0, width, height);
  if (!layout) return;

  for (const stroke of layout.strokes) {
    if (stroke.points.length === 0) continue;
    context.beginPath();
    context.globalCompositeOperation = "source-over";
    context.strokeStyle = stroke.color;
    context.fillStyle = stroke.color;
    context.shadowColor = stroke.color;
    context.shadowBlur = 12;
    context.lineWidth = stroke.width;
    context.lineCap = "round";
    context.lineJoin = "round";
    if (stroke.points.length === 1) {
      context.arc(
        stroke.points[0].x * width,
        stroke.points[0].y * height,
        stroke.width / 2,
        0,
        Math.PI * 2
      );
      context.fill();
    } else {
      context.moveTo(stroke.points[0].x * width, stroke.points[0].y * height);
      for (const point of stroke.points.slice(1)) {
        context.lineTo(point.x * width, point.y * height);
      }
      context.stroke();
    }
  }

  context.globalCompositeOperation = "destination-out";
  context.shadowBlur = 0;
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const eraserStroke of layout.eraserStrokes ?? []) {
    if (eraserStroke.points.length === 0) continue;
    context.beginPath();
    context.lineWidth = eraserStroke.width;
    if (eraserStroke.points.length === 1) {
      context.arc(
        eraserStroke.points[0].x * width,
        eraserStroke.points[0].y * height,
        eraserStroke.width / 2,
        0,
        Math.PI * 2
      );
      context.fill();
    } else {
      context.moveTo(eraserStroke.points[0].x * width, eraserStroke.points[0].y * height);
      for (const point of eraserStroke.points.slice(1)) {
        context.lineTo(point.x * width, point.y * height);
      }
      context.stroke();
    }
  }
  context.globalCompositeOperation = "source-over";
}

export default function StoryRenderer({
  story,
  className,
  showInteractiveOverlays = true,
}: {
  story: Pick<StoryRecord, "mediaType" | "mediaUrl" | "caption" | "layout">;
  className?: string;
  showInteractiveOverlays?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const repaint = () => {
      const bounds = canvas.getBoundingClientRect();
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(bounds.width * pixelRatio));
      canvas.height = Math.max(1, Math.round(bounds.height * pixelRatio));
      const context = canvas.getContext("2d");
      context?.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      drawStrokes(canvas, story.layout, bounds.width, bounds.height);
    };

    repaint();
    window.addEventListener("resize", repaint);
    return () => window.removeEventListener("resize", repaint);
  }, [story.layout]);

  return (
    <div className={cn("relative aspect-[9/16] overflow-hidden bg-[var(--app-bg)]", className)}>
      {story.mediaType === "image" ? (
        <img src={story.mediaUrl} alt={story.caption || "Story"} className="h-full w-full object-cover"  loading="lazy" decoding="async"/>
      ) : (
        <video
          src={story.mediaUrl}
          className="h-full w-full object-cover"
          muted={story.layout?.videoMuted ?? false}
          controls
          loop
        />
      )}

      <div className={cn("absolute inset-0", story.layout ? `story-filter-${story.layout.filter}` : "")} />
      {showInteractiveOverlays ? (
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      ) : null}

      {showInteractiveOverlays
        ? story.layout?.texts.map((text) => (
        <div
          key={text.id}
          className={cn(
            "absolute px-3 py-2 text-center text-lg font-semibold shadow-[0_12px_28px_rgba(0,0,0,0.35)]",
            fontClassMap[text.fontStyle],
            text.fontStyle === "neon" && "drop-shadow-[0_0_16px_rgba(255,255,255,0.78)]"
          )}
          style={{
            left: `${text.x * 100}%`,
            top: `${text.y * 100}%`,
            width: `${text.width * 100}%`,
            transform: `rotate(${text.rotation}deg)`,
            color: text.color,
            background: text.background,
          }}
        >
          {text.text}
        </div>
      ))
        : null}

      {showInteractiveOverlays
        ? story.layout?.stickers.map((sticker) => (
        <div
          key={sticker.id}
          className="absolute select-none drop-shadow-[0_14px_24px_rgba(0,0,0,0.35)]"
          style={{
            left: `${sticker.x * 100}%`,
            top: `${sticker.y * 100}%`,
            fontSize: `${sticker.size}px`,
            transform: `rotate(${sticker.rotation}deg)`,
          }}
        >
          {sticker.emoji}
        </div>
      ))
        : null}

      {story.layout?.music ? (
        <>
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-full bg-[var(--app-panel)]/95 p-1.5 pr-4 shadow-xl scale-90 sm:scale-100">
             <img src={story.layout.music.thumbnailUrl} className="h-10 w-10 rounded-full object-cover shadow-sm animate-[spin_6s_linear_infinite]"  loading="lazy" decoding="async"/>
             <div className="flex flex-col min-w-0 max-w-[140px]">
                <p className="truncate text-sm font-bold text-[var(--app-text)] leading-tight">{story.layout.music.title}</p>
                <p className="text-xs font-semibold text-[var(--app-text)]/60 truncate leading-tight">{story.layout.music.artist}</p>
             </div>
          </div>
          <iframe
            src={`https://www.youtube.com/embed/${story.layout.music.id}?start=${story.layout.music.startSeconds}&end=${story.layout.music.endSeconds}&autoplay=1&controls=0&playsinline=1&loop=1`}
            allow="autoplay"
            className="absolute opacity-0 pointer-events-none w-1 h-1"
          />
        </>
      ) : null}
    </div>
  );
}
