import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";

const BLOCKED_KEYS = new Set(["i", "j", "c", "k", "u", "s"]);
const DEVTOOLS_THRESHOLD = 170;

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const tagName = target.tagName.toLowerCase();
  return tagName === "input" || tagName === "textarea" || tagName === "select" || target.isContentEditable;
}

export default function InspectionGuard() {
  const [showWarning, setShowWarning] = useState(false);

  useEffect(() => {
    let warningTimeout: number | undefined;

    const warn = () => {
      window.clearTimeout(warningTimeout);
      setShowWarning(true);
      warningTimeout = window.setTimeout(() => setShowWarning(false), 2600);
    };

    const block = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      warn();
    };

    const handleContextMenu = (event: MouseEvent) => {
      block(event);
    };

    const handleDragStart = (event: DragEvent) => {
      if (!isEditableTarget(event.target)) {
        block(event);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const hasCommandKey = event.ctrlKey || event.metaKey;
      const isDevToolsShortcut =
        event.key === "F12" ||
        (hasCommandKey && event.shiftKey && BLOCKED_KEYS.has(key)) ||
        (hasCommandKey && !event.shiftKey && (key === "u" || key === "s"));

      if (isDevToolsShortcut) {
        block(event);
      }
    };

    const checkDevToolsSize = () => {
      const widthGap = Math.abs(window.outerWidth - window.innerWidth);
      const heightGap = Math.abs(window.outerHeight - window.innerHeight);

      if (widthGap > DEVTOOLS_THRESHOLD || heightGap > DEVTOOLS_THRESHOLD) {
        warn();
      }
    };

    document.addEventListener("contextmenu", handleContextMenu, true);
    document.addEventListener("dragstart", handleDragStart, true);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", checkDevToolsSize);

    const devToolsInterval = window.setInterval(checkDevToolsSize, 1200);

    return () => {
      window.clearTimeout(warningTimeout);
      window.clearInterval(devToolsInterval);
      document.removeEventListener("contextmenu", handleContextMenu, true);
      document.removeEventListener("dragstart", handleDragStart, true);
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", checkDevToolsSize);
    };
  }, []);

  if (!showWarning) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[10000] flex justify-center px-4">
      <div className="flex max-w-sm items-center gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-panel-strong)] px-4 py-3 text-sm font-semibold text-app shadow-[var(--app-shadow)] backdrop-blur-xl">
        <ShieldAlert className="h-5 w-5 shrink-0 text-[var(--app-accent)]" />
        <span>Inspection tools are disabled on ConvoSphere.</span>
      </div>
    </div>
  );
}
