import { Loader2, RefreshCw, UserMinus, Clock } from "lucide-react";
import type { ConvoCadeConnectionState } from "../types";
import { cn } from "../../../utils/cn";

type GameStatusBannerProps = {
  state: ConvoCadeConnectionState;
  opponentName?: string;
  onRetry?: () => void;
  onReturnLobby?: () => void;
};

export default function GameStatusBanner({
  state,
  opponentName = "Opponent",
  onRetry,
  onReturnLobby,
}: GameStatusBannerProps) {
  if (state === "connected") return null;

  const config = {
    waiting: {
      icon: Clock,
      spin: false,
      title: `Waiting for ${opponentName}…`,
      detail: "Your table is ready. Play starts the moment they join.",
      tone: "border-[#F2A900] bg-[#F2A900]/15 text-[var(--cc-table-text)]",
      iconTone: "bg-[#F2A900] text-[#17211E]",
    },
    reconnecting: {
      icon: Loader2,
      spin: true,
      title: "Reconnecting to table…",
      detail: "Syncing the latest move. Your progress is safe.",
      tone: "border-[#163F35] bg-[#163F35]/12 text-[var(--cc-table-text)]",
      iconTone: "bg-[#163F35] text-[#FBFCF8]",
    },
    "opponent-left": {
      icon: UserMinus,
      spin: false,
      title: `${opponentName} left the table`,
      detail: "You can wait for them to return or head back to the lobby.",
      tone: "border-[#E5533D] bg-[#E5533D]/14 text-[var(--cc-table-text)]",
      iconTone: "bg-[#E5533D] text-[#FBFCF8]",
    },
  }[state];

  const Icon = config.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5",
        config.tone
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", config.iconTone)}>
          <Icon className={cn("h-4 w-4", config.spin && "animate-spin")} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="cc-display truncate text-sm font-bold leading-tight">{config.title}</p>
          <p className="text-xs text-[var(--cc-table-muted)]">{config.detail}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {state === "reconnecting" && onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--cc-table-primary)] px-3 py-1.5 text-xs font-bold text-[var(--cc-table-on-primary)] transition-[transform,opacity] hover:opacity-90"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        ) : null}
        {state === "opponent-left" && onReturnLobby ? (
          <button
            type="button"
            onClick={onReturnLobby}
            className="inline-flex min-h-[38px] items-center rounded-xl bg-[#E5533D] px-3 py-1.5 text-xs font-bold text-[#FBFCF8] transition-[transform,opacity] hover:opacity-90"
          >
            Back to lobby
          </button>
        ) : null}
      </div>
    </div>
  );
}
