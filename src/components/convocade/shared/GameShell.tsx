import type { ReactNode } from "react";
import { ArrowLeft, Minus, Smartphone, Timer, Volume2, VolumeX } from "lucide-react";
import type { GameFeedback } from "../feedback";
import type { ConvoCadeConnectionState, ConvoCadePlayerInfo } from "../types";
import GameStatusBanner from "./GameStatusBanner";
import { cn } from "../../../utils/cn";

type GameShellProps = {
  title: string;
  subtitle?: string;
  players: [ConvoCadePlayerInfo, ConvoCadePlayerInfo];
  activePlayerId: string;
  scores: [number | string, number | string];
  turnLabel: string;
  timerSeconds: number;
  connectionState?: ConvoCadeConnectionState;
  feedback: GameFeedback;
  children: ReactNode;
  footer?: ReactNode;
  onBackToLobby: () => void;
  onMinimize?: () => void;
  onRetryConnection?: () => void;
};

function formatClock(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function PlayerChip({
  player,
  score,
  isActive,
  align,
}: {
  player: ConvoCadePlayerInfo;
  score: number | string;
  isActive: boolean;
  align: "left" | "right";
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5 transition-[transform,opacity] sm:px-3 sm:py-2",
        align === "right" && "flex-row-reverse text-right",
        isActive
          ? "border-[#F2A900] bg-[#163F35] text-[#FBFCF8]"
          : "border-[var(--cc-table-border)] bg-[var(--cc-table-card)] text-[var(--cc-table-text)]"
      )}
    >
      <div
        className={cn(
          "cc-display grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-extrabold",
          isActive ? "bg-[#F2A900] text-[#17211E]" : "bg-[var(--cc-table-raised)] text-[var(--cc-table-text)]"
        )}
      >
        {player.badge || player.name.slice(0, 1).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="cc-display truncate text-xs font-bold leading-tight sm:text-sm">{player.name}</p>
        <p className={cn("text-[10px] font-semibold uppercase tracking-[0.1em]", isActive ? "text-[#F2A900]" : "text-[var(--cc-table-muted)]")}>
          {isActive ? "Turn" : "Ready"}
        </p>
      </div>
      <span className="cc-display shrink-0 text-base font-extrabold tabular-nums sm:text-lg">
        {score}
      </span>
    </div>
  );
}

export default function GameShell({
  title,
  subtitle,
  players,
  activePlayerId,
  scores,
  turnLabel,
  timerSeconds,
  connectionState = "connected",
  feedback,
  children,
  footer,
  onBackToLobby,
  onMinimize,
  onRetryConnection,
}: GameShellProps) {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[var(--cc-table-bg)] text-[var(--cc-table-text)]">
      {/* Compact top bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--cc-table-border)] bg-[var(--cc-table-card)] px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              feedback.playTap();
              onBackToLobby();
            }}
            aria-label="Back to lobby"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-[var(--cc-table-border)] bg-[var(--cc-table-bg)] text-[var(--cc-table-text)] transition-[transform,opacity] hover:opacity-85"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="cc-display truncate text-base font-extrabold leading-tight">{title}</h1>
            {subtitle ? <p className="truncate text-[11px] text-[var(--cc-table-muted)]">{subtitle}</p> : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="cc-display inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--cc-table-border)] bg-[var(--cc-table-raised)] px-2.5 text-xs font-bold tabular-nums text-[var(--cc-table-text)]">
            <Timer className="h-3.5 w-3.5 text-[#E5533D]" aria-hidden="true" />
            {formatClock(timerSeconds)}
          </span>
          <button
            type="button"
            onClick={feedback.toggleSound}
            aria-pressed={feedback.soundEnabled}
            aria-label={feedback.soundEnabled ? "Mute sound" : "Enable sound"}
            className={cn(
              "grid h-10 w-10 place-items-center rounded-xl border-2 transition-[transform,opacity]",
              feedback.soundEnabled
                ? "border-[#163F35] bg-[#163F35] text-[#FBFCF8]"
                : "border-[var(--cc-table-border)] bg-[var(--cc-table-bg)] text-[var(--cc-table-muted)]"
            )}
          >
            {feedback.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={feedback.toggleVibration}
            aria-pressed={feedback.vibrationEnabled}
            aria-label={feedback.vibrationEnabled ? "Disable vibration" : "Enable vibration"}
            className={cn(
              "grid h-10 w-10 place-items-center rounded-xl border-2 transition-[transform,opacity]",
              feedback.vibrationEnabled
                ? "border-[#F2A900] bg-[#F2A900] text-[#17211E]"
                : "border-[var(--cc-table-border)] bg-[var(--cc-table-bg)] text-[var(--cc-table-muted)]"
            )}
          >
            <Smartphone className="h-4 w-4" />
          </button>
          {onMinimize ? (
            <button
              type="button"
              onClick={() => {
                feedback.playTap();
                onMinimize();
              }}
              aria-label="Minimize game"
              className="grid h-10 w-10 place-items-center rounded-xl border-2 border-[var(--cc-table-border)] bg-[var(--cc-table-bg)] text-[var(--cc-table-text)] transition-[transform,opacity] hover:opacity-85"
            >
              <Minus className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </header>

      {/* Players, score & turn strip */}
      <div className="shrink-0 px-3 pt-2.5 sm:px-5">
        <div className="mx-auto grid w-full max-w-4xl grid-cols-[1fr_auto_1fr] items-center gap-2">
          <PlayerChip
            player={players[0]}
            score={scores[0]}
            isActive={activePlayerId === players[0].id}
            align="left"
          />
          <span className="cc-display hidden rounded-full bg-[var(--cc-table-card)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--cc-table-muted)] sm:inline-flex">
            {turnLabel}
          </span>
          <PlayerChip
            player={players[1]}
            score={scores[1]}
            isActive={activePlayerId === players[1].id}
            align="right"
          />
        </div>
        <p className="mt-1.5 text-center text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--cc-table-muted)] sm:hidden">
          {turnLabel}
        </p>
        {connectionState !== "connected" ? (
          <div className="mx-auto mt-2 w-full max-w-4xl">
            <GameStatusBanner
              state={connectionState}
              opponentName={players[1].name}
              onRetry={onRetryConnection}
              onReturnLobby={onBackToLobby}
            />
          </div>
        ) : null}
      </div>

      {/* Main board stage — gets the majority of viewport space */}
      <main className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-3 py-2.5 sm:px-5 sm:py-4">
        {children}
      </main>

      {/* Optional compact controls footer */}
      {footer ? (
        <footer className="shrink-0 border-t border-[var(--cc-table-border)] bg-[var(--cc-table-card)] px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-5">
          <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-center gap-2">
            {footer}
          </div>
        </footer>
      ) : null}
    </div>
  );
}
