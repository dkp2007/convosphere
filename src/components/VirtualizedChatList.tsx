import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type VirtualizedChatListProps<T> = {
  items: readonly T[];
  itemHeight?: number;
  overscan?: number;
  className?: string;
  getKey: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  emptyState?: ReactNode;
};

/**
 * Lightweight fixed-height virtualizer for long chat lists.
 * Uses transform positioning only so scrolling stays GPU-composited.
 */
export default function VirtualizedChatList<T>({
  items,
  itemHeight = 76,
  overscan = 6,
  className = "",
  getKey,
  renderItem,
  emptyState = null,
}: VirtualizedChatListProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(640);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const syncSize = () => setViewportHeight(node.clientHeight || 640);
    syncSize();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(syncSize);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const handleScroll = useCallback(() => {
    const node = containerRef.current;
    if (node) {
      setScrollTop(node.scrollTop);
    }
  }, []);

  const totalHeight = items.length * itemHeight;

  const { startIndex, endIndex } = useMemo(() => {
    if (items.length <= 40) {
      return { startIndex: 0, endIndex: items.length };
    }
    const start = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
    const visibleCount = Math.ceil(viewportHeight / itemHeight) + overscan * 2;
    const end = Math.min(items.length, start + visibleCount);
    return { startIndex: start, endIndex: end };
  }, [itemHeight, items.length, overscan, scrollTop, viewportHeight]);

  const visibleItems = useMemo(
    () => items.slice(startIndex, endIndex),
    [endIndex, items, startIndex]
  );

  if (items.length === 0) {
    return (
      <div ref={containerRef} className={className}>
        {emptyState}
      </div>
    );
  }

  // For short lists, render in normal flow so dynamic content height stays exact.
  if (items.length <= 40) {
    return (
      <div ref={containerRef} className={className}>
        {items.map((item, index) => (
          <div key={getKey(item)}>{renderItem(item, index)}</div>
        ))}
      </div>
    );
  }

  return (
    <div ref={containerRef} onScroll={handleScroll} className={className}>
      <div style={{ position: "relative", height: `${totalHeight}px`, width: "100%" }}>
        {visibleItems.map((item, localIndex) => {
          const index = startIndex + localIndex;
          return (
            <div
              key={getKey(item)}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                transform: `translateY(${index * itemHeight}px)`,
                willChange: "transform",
              }}
            >
              {renderItem(item, index)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
