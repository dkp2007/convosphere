import { formatDistanceToNowStrict } from "date-fns";
import { MoreHorizontal, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { StoryRecord, UserProfile } from "../lib/appTypes";
import Avatar from "./Avatar";
import StoryRenderer from "./StoryRenderer";

type StoryViewerOverlayProps = {
  story: StoryRecord;
  currentUser: UserProfile;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onRemove?: () => void;
};

const QUICK_REACTIONS = [
  String.fromCodePoint(0x1f44d),
  String.fromCodePoint(0x2764, 0xfe0f),
  String.fromCodePoint(0x1f525),
  String.fromCodePoint(0x2728),
  String.fromCodePoint(0x1f602),
];

export default function StoryViewerOverlay({
  story,
  currentUser,
  onClose,
  onReact,
  onRemove,
}: StoryViewerOverlayProps) {
  const [progress, setProgress] = useState(0);
  const duration = story.mediaType === "video" ? 15000 : 5000;
  const authorName = story.author?.displayName || "Unknown";

  useEffect(() => {
    const start = performance.now();
    let animationFrame = 0;

    const animate = (time: number) => {
      const currentProgress = Math.min(((time - start) / duration) * 100, 100);
      setProgress(currentProgress);
      if (currentProgress >= 100) {
        onClose();
        return;
      }
      animationFrame = requestAnimationFrame(animate);
    };

    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [duration, onClose, story.id]);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-app">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-app bg-panel-strong px-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-app bg-panel-soft text-app-muted transition hover:text-app"
            aria-label="Close moment"
          >
            <X className="h-4 w-4" />
          </button>
          <Avatar user={story.author || undefined} fallback={authorName} size="sm" />
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-app">{authorName}</h3>
            <p className="text-[11px] text-app-muted">
              {formatDistanceToNowStrict(story.createdAt, { addSuffix: true })}
            </p>
          </div>
        </div>

        {story.author?.id === currentUser.id && onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-app bg-panel-soft text-app-muted transition hover:text-app"
            aria-label="Moment options"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        ) : null}
      </header>

      <div className="flex min-h-0 flex-1 items-center justify-center p-3 sm:p-5">
        <div className="relative h-full max-h-[760px] w-auto max-w-full aspect-[9/16] overflow-hidden border border-app bg-panel-strong shadow-[0_18px_50px_rgba(0,0,0,0.24)]">
          <StoryRenderer story={story} className="h-full w-full" showInteractiveOverlays={true} />
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/30">
            <div className="h-full bg-[var(--app-cyan)]" style={{ width: `${progress}%` }} />
          </div>
          {story.caption ? (
            <div className="absolute inset-x-3 bottom-4 border border-white/10 bg-black/42 px-3 py-2 text-xs leading-5 text-white backdrop-blur-sm">
              {story.caption}
            </div>
          ) : null}
        </div>
      </div>

      <footer className="flex h-14 shrink-0 items-center justify-center gap-2 border-t border-app bg-panel-strong px-3">
        {QUICK_REACTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onReact(emoji)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-app bg-panel-soft text-lg transition hover:bg-[var(--app-panel)]"
            aria-label="React"
          >
            {emoji}
          </button>
        ))}
      </footer>
    </div>
  );
}
