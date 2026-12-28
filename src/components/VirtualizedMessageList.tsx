import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type VirtualizedMessageListProps<T> = {
  items: readonly T[];
  threshold?: number;
  pageSize?: number;
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
};

/**
 * Windowed renderer for long message threads.
 * Renders the latest `pageSize` messages immediately and smoothly expands upward
 * when the user scrolls near the top or clicks "Load earlier messages", keeping
 * variable-height message bubbles completely accurate with zero layout jumps.
 */
export default function VirtualizedMessageList<T>({
  items,
  threshold = 60,
  pageSize = 60,
  getKey,
  renderItem,
  scrollContainerRef,
}: VirtualizedMessageListProps<T>) {
  const [renderedCount, setRenderedCount] = useState(pageSize);
  const previousHeightRef = useRef<number | null>(null);
  const lastTailKeyRef = useRef<string | null>(null);

  const tailKey = items.length > 0 ? getKey(items[items.length - 1]) : null;

  // Reset window cleanly when switching to a different chat thread.
  useEffect(() => {
    if (items.length <= threshold) {
      setRenderedCount(items.length);
    } else if (lastTailKeyRef.current === null) {
      setRenderedCount(pageSize);
    }
    lastTailKeyRef.current = tailKey;
  }, [items.length, pageSize, tailKey, threshold]);

  const hiddenCount = items.length > threshold ? Math.max(0, items.length - renderedCount) : 0;

  const visibleSlice = useMemo(
    () => (hiddenCount > 0 ? items.slice(hiddenCount) : items),
    [hiddenCount, items]
  );

  const loadOlder = useCallback(() => {
    const container = scrollContainerRef.current;
    if (container) {
      previousHeightRef.current = container.scrollHeight;
    }
    setRenderedCount((current) => Math.min(items.length, current + pageSize));
  }, [items.length, pageSize, scrollContainerRef]);

  // Preserve scroll position when prepending earlier messages.
  useEffect(() => {
    const previousHeight = previousHeightRef.current;
    const container = scrollContainerRef.current;
    if (previousHeight !== null && container) {
      const nextHeight = container.scrollHeight;
      container.scrollTop += Math.max(0, nextHeight - previousHeight);
      previousHeightRef.current = null;
    }
  }, [renderedCount, scrollContainerRef]);

  useEffect(() => {
    if (hiddenCount === 0) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      if (container.scrollTop <= 120 && previousHeightRef.current === null) {
        loadOlder();
      }
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [hiddenCount, loadOlder, scrollContainerRef]);

  return (
    <>
      {hiddenCount > 0 ? (
        <div className="flex justify-center py-2">
          <button
            type="button"
            onClick={loadOlder}
            className="rounded-full border border-border bg-raised px-4 py-1.5 text-xs font-semibold text-foreground transition-[transform,opacity] hover:opacity-85"
          >
            Load earlier messages ({hiddenCount} more)
          </button>
        </div>
      ) : null}
      {visibleSlice.map((item) => (
        <div key={getKey(item)}>{renderItem(item)}</div>
      ))}
    </>
  );
}
