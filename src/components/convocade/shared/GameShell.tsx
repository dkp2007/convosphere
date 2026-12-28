import type { ReactNode } from "react";
import { ArrowLeft, Minus, Smartphone, Timer, Volume2, VolumeX, X } from "lucide-react";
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
  onClose?: () => void;
  onRetryConnection?: () => void;
};

function formatClock(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

function PlayerChip({ player, score, isActive, align }: { player: ConvoCadePlayerInfo; score: number | string; isActive: boolean; align: "left" | "right" }) {
  return (
    <div className={cn("flex min-w-0 items-center gap-2 rounded-xl border px-2 py-1.5", align === "right" && "flex-row-reverse text-right", isActive ? "border-[#F2A900] bg-[#163F35] text-[#FBFCF8]" : "border-[var(--cc-table-border)] bg-[var(--cc-table-card)] text-[var(--cc-table-text)]")}>
      <div className={cn("cc-display grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-extrabold", isActive ? "bg-[#F2A900] text-[#17211E]" : "bg-[var(--cc-table-raised)] text-[var(--cc-table-text)]")}>{player.badge || player.name.slice(0, 1).toUpperCase()}</div>
      <div className="min-w-0 flex-1"><p className="cc-display truncate text-xs font-bold leading-tight">{player.name}</p><p className={cn("text-[10px] font-semibold uppercase tracking-[.1em]", isActive ? "text-[#F2A900]" : "text-[var(--cc-table-muted)]")}>{isActive ? "Turn" : "Ready"}</p></div>
      <span className="cc-display shrink-0 text-base font-extrabold tabular-nums">{score}</span>
    </div>
  );
}

export default function GameShell({ title, subtitle, players, activePlayerId, scores, turnLabel, timerSeconds, connectionState = "connected", feedback, children, footer, onBackToLobby, onMinimize, onClose, onRetryConnection }: GameShellProps) {
  return (
    <div className="flex h-[100dvh] min-h-0 w-full flex-col overflow-hidden bg-[var(--cc-table-bg)] pb-[env(safe-area-inset-bottom)] text-[var(--cc-table-text)]">
      <header className="flex h-[56px] shrink-0 items-center justify-between gap-2 border-b border-[var(--cc-table-border)] bg-[var(--cc-table-card)] px-2 pt-[env(safe-area-inset-top)] sm:px-4">
        <div className="flex min-w-0 items-center gap-2"><button type="button" onClick={() => { feedback.playTap(); onBackToLobby(); }} aria-label="Back to lobby" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-[var(--cc-table-border)] bg-[var(--cc-table-bg)] text-[var(--cc-table-text)] transition hover:bg-[var(--cc-table-raised)] active:translate-y-px"><ArrowLeft className="h-4 w-4" /></button><div className="min-w-0"><h1 className="cc-display truncate text-sm font-extrabold leading-tight sm:text-base">{title}</h1>{subtitle ? <p className="hidden truncate text-[11px] text-[var(--cc-table-muted)] sm:block">{subtitle}</p> : null}</div></div>
        <div className="flex shrink-0 items-center gap-1"><span className="cc-display inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--cc-table-border)] bg-[var(--cc-table-raised)] px-2 text-xs font-bold tabular-nums"><Timer className="h-3.5 w-3.5 text-[#E5533D]" />{formatClock(timerSeconds)}</span><button type="button" onClick={feedback.toggleSound} aria-label={feedback.soundEnabled ? "Mute sound" : "Enable sound"} className={cn("grid h-9 w-9 place-items-center rounded-lg border", feedback.soundEnabled ? "border-[#163F35] bg-[#163F35] text-[#FBFCF8]" : "border-[var(--cc-table-border)] text-[var(--cc-table-muted)]")}>{feedback.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}</button><button type="button" onClick={feedback.toggleVibration} aria-label={feedback.vibrationEnabled ? "Disable vibration" : "Enable vibration"} className={cn("grid h-9 w-9 place-items-center rounded-lg border", feedback.vibrationEnabled ? "border-[#F2A900] bg-[#F2A900] text-[#17211E]" : "border-[var(--cc-table-border)] text-[var(--cc-table-muted)]")}><Smartphone className="h-4 w-4" /></button>{onMinimize ? <button type="button" onClick={() => { feedback.playTap(); onMinimize(); }} aria-label="Minimize game" className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--cc-table-border)] text-[var(--cc-table-muted)]"><Minus className="h-4 w-4" /></button> : null}{onClose ? <button type="button" onClick={onClose} aria-label="Close game" className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--cc-table-border)] text-[var(--cc-table-muted)]"><X className="h-4 w-4" /></button> : null}</div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-1 px-2 py-1.5 sm:px-4 lg:grid-cols-[minmax(140px,180px)_minmax(0,1fr)_minmax(140px,180px)] lg:grid-rows-1 lg:gap-4 lg:py-3">
        <aside className="order-1 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 lg:flex lg:flex-col lg:justify-center lg:gap-2"><PlayerChip player={players[0]} score={scores[0]} isActive={activePlayerId === players[0].id} align="left" /><span className="cc-display rounded-full px-2 text-center text-[10px] font-bold uppercase tracking-[.1em] text-[var(--cc-table-muted)] lg:hidden">{turnLabel}</span><div className="lg:hidden"><PlayerChip player={players[1]} score={scores[1]} isActive={activePlayerId === players[1].id} align="right" /></div><div className="hidden lg:block"><PlayerChip player={players[1]} score={scores[1]} isActive={activePlayerId === players[1].id} align="left" /></div></aside>
        <main className="order-2 min-h-0 min-w-0 overflow-hidden"><div className="flex h-full min-h-0 min-w-0 items-center justify-center">{children}</div></main>
        <aside className="order-3 hidden min-h-0 flex-col justify-center gap-3 lg:flex"><div className="rounded-xl border border-[var(--cc-table-border)] bg-[var(--cc-table-card)] px-3 py-2 text-center"><p className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--cc-table-muted)]">Turn</p><p className="cc-display mt-1 text-sm font-extrabold">{turnLabel}</p></div>{connectionState !== "connected" ? <GameStatusBanner state={connectionState} opponentName={players[1].name} onRetry={onRetryConnection} onReturnLobby={onBackToLobby} /> : null}</aside>
      </div>

      {connectionState !== "connected" ? <div className="shrink-0 px-2 pb-1 lg:hidden"><GameStatusBanner state={connectionState} opponentName={players[1].name} onRetry={onRetryConnection} onReturnLobby={onBackToLobby} /></div> : null}
      {footer ? <footer className="flex min-h-[56px] shrink-0 items-center justify-center border-t border-[var(--cc-table-border)] bg-[var(--cc-table-card)] px-2 py-2 sm:px-4"><div className="flex w-full max-w-4xl items-center justify-center gap-2 overflow-hidden">{footer}</div></footer> : null}
    </div>
  );
}
