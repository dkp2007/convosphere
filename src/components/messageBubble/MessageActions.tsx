import { ChevronDown, Edit3, Flag, Forward, Reply, SmilePlus, SplitSquareVertical, Star } from "lucide-react";

const REACTION_OPTIONS = [
  String.fromCodePoint(0x2764, 0xfe0f),
  String.fromCodePoint(0x1f602),
  String.fromCodePoint(0x1f44d),
  String.fromCodePoint(0x1f525),
  String.fromCodePoint(0x1f62d),
  String.fromCodePoint(0x1f62e),
  String.fromCodePoint(0x1f44f),
  String.fromCodePoint(0x1f389),
  String.fromCodePoint(0x1f64f),
  String.fromCodePoint(0x1f60d),
];

type MessageActionsProps = {
  isHovered: boolean;
  showMenu: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onForward: () => void;
  onEdit?: () => void;
  onReport?: () => void;
  onStar?: () => void;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onOpenThread?: () => void;
  isLightTheme?: boolean;
};

export default function MessageActions({
  isHovered,
  showMenu,
  onToggleMenu,
  onCloseMenu,
  onForward,
  onEdit,
  onReport,
  onStar,
  onReact,
  onReply,
  onOpenThread,
}: MessageActionsProps) {
  return (
    <>
      {isHovered ? (
        <button
          type="button"
          onClick={onToggleMenu}
          className="absolute right-2 top-2 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-app bg-panel-strong/95 text-app-muted shadow-sm transition hover:bg-panel-soft hover:text-app"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      ) : null}

      {showMenu ? (
        <div className="absolute right-0 top-8 z-50 flex w-48 flex-col overflow-hidden rounded-2xl border border-app bg-panel-strong text-app shadow-[var(--app-shadow)]">
          <div className="grid grid-cols-5 gap-1 border-b border-app p-2">
            {REACTION_OPTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onReact(emoji);
                  onCloseMenu();
                }}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-lg transition hover:bg-panel-soft hover:scale-110"
              >
                {emoji}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              onReply();
              onCloseMenu();
            }}
            className="flex items-center gap-2 px-4 py-3 text-left text-sm leading-none text-app transition hover:bg-panel-soft"
          >
            <Reply className="h-4 w-4 shrink-0" />
            Reply
          </button>
          {onOpenThread ? (
            <button
              type="button"
              onClick={() => {
                onOpenThread();
                onCloseMenu();
              }}
              className="flex items-center gap-2 px-4 py-3 text-left text-sm leading-none text-app transition hover:bg-panel-soft"
            >
              <SplitSquareVertical className="h-4 w-4 shrink-0" />
              Thread
            </button>
          ) : null}
          {onEdit ? (
            <button
              type="button"
              onClick={() => {
                onEdit();
                onCloseMenu();
              }}
              className="flex items-center gap-2 px-4 py-3 text-left text-sm leading-none text-app transition hover:bg-panel-soft"
            >
              <Edit3 className="h-4 w-4 shrink-0" />
              Edit message
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              onReact(String.fromCodePoint(0x2764, 0xfe0f));
              onCloseMenu();
            }}
            className="flex items-center gap-2 px-4 py-3 text-left text-sm leading-none text-app transition hover:bg-panel-soft"
          >
            <SmilePlus className="h-4 w-4 shrink-0" />
            React
          </button>
          <button
            type="button"
            onClick={() => {
              onForward();
              onCloseMenu();
            }}
            className="flex items-center gap-2 px-4 py-3 text-left text-sm leading-none text-app transition hover:bg-panel-soft"
          >
            <Forward className="h-4 w-4 shrink-0" />
            Forward
          </button>
          {onStar ? (
            <button
              type="button"
              onClick={() => {
                onStar();
                onCloseMenu();
              }}
              className="flex items-center gap-2 px-4 py-3 text-left text-sm leading-none text-app transition hover:bg-panel-soft"
            >
              <Star className="h-4 w-4 shrink-0" />
              Star message
            </button>
          ) : null}
          {onReport ? (
            <button
              type="button"
              onClick={() => {
                onReport();
                onCloseMenu();
              }}
              className="flex items-center gap-2 px-4 py-3 text-left text-sm leading-none text-app transition hover:bg-panel-soft"
            >
              <Flag className="h-4 w-4 shrink-0 text-[var(--app-accent)]" />
              Report
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
