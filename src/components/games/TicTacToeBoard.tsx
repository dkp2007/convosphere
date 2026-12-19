import { useMemo } from "react";
import { Circle, Sparkles, Trophy, X } from "lucide-react";
import toast from "react-hot-toast";
import { useMutation } from "../../lib/supabaseBackend";
import { api } from "../../lib/supabaseApi";
import { useAuthContext } from "../../contexts/AuthContext";
import { useThemeContext } from "../../contexts/ThemeContext";
import type { MessageRecord, TicTacToeCell, TicTacToeGamePayload } from "../../lib/appTypes";
import { cn } from "../../utils/cn";
import "../convocade/GamePlayground.module.css";

type TicTacToeBoardProps = {
  message: MessageRecord;
  game: TicTacToeGamePayload;
};

const WINNING_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

const STRIKE_LINES: Record<string, { x1: number; y1: number; x2: number; y2: number }> = {
  "0-1-2": { x1: 12, y1: 16.7, x2: 88, y2: 16.7 },
  "3-4-5": { x1: 12, y1: 50, x2: 88, y2: 50 },
  "6-7-8": { x1: 12, y1: 83.3, x2: 88, y2: 83.3 },
  "0-3-6": { x1: 16.7, y1: 12, x2: 16.7, y2: 88 },
  "1-4-7": { x1: 50, y1: 12, x2: 50, y2: 88 },
  "2-5-8": { x1: 83.3, y1: 12, x2: 83.3, y2: 88 },
  "0-4-8": { x1: 12, y1: 12, x2: 88, y2: 88 },
  "2-4-6": { x1: 88, y1: 12, x2: 12, y2: 88 },
};

function getWinningLine(board: TicTacToeCell[]) {
  return WINNING_LINES.find(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c]) ?? null;
}

function getStatus(game: TicTacToeGamePayload, currentUserId: string) {
  if (game.winner === "draw") return { label: "Draw game", detail: "A perfectly balanced board" };
  if (game.winner) {
    const won = game.winner === currentUserId;
    return { label: won ? "You won" : "Round complete", detail: won ? "Great placement" : "Your opponent took the line" };
  }
  const yourTurn = game.turn === currentUserId;
  return { label: yourTurn ? "Your turn" : "Opponent's turn", detail: yourTurn ? "Choose an open square" : "Waiting for the next move" };
}

function Mark({ value, small = false }: { value: TicTacToeCell; small?: boolean }) {
  if (value === "X") return <X aria-label="X" className={cn("text-[var(--app-accent)]", small ? "h-4 w-4" : "h-10 w-10 sm:h-12 sm:w-12")} strokeWidth={2.8} />;
  if (value === "O") return <Circle aria-label="O" className={cn("text-[var(--app-cyan)]", small ? "h-4 w-4" : "h-9 w-9 sm:h-11 sm:w-11")} strokeWidth={2.8} />;
  return null;
}

export default function TicTacToeBoard({ message, game }: TicTacToeBoardProps) {
  const { sessionToken, user } = useAuthContext();
  const { theme } = useThemeContext();
  const isLightTheme = theme === "light";
  const makeGameMove = useMutation(api.chats.makeGameMove);
  const currentUserId = user?.id ?? "";
  const myMark: TicTacToeCell = game.players.x === currentUserId ? "X" : game.players.o === currentUserId ? "O" : null;
  const isMyTurn = game.turn === currentUserId;
  const winningLine = useMemo(() => getWinningLine(game.board), [game.board]);
  const strikeLine = winningLine ? STRIKE_LINES[winningLine.join("-")] : null;
  const status = getStatus(game, currentUserId);
  const isFinished = game.winner !== null;

  const handleMove = async (position: number) => {
    if (!sessionToken || !user || !isMyTurn || isFinished || game.board[position]) return;
    try {
      await makeGameMove({ sessionToken, messageId: message.id as never, position });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not make that move");
    }
  };

  const surface = isLightTheme
    ? "border-slate-200/90 bg-white/95 text-slate-900 shadow-[0_20px_45px_rgba(15,23,42,0.08)]"
    : "border-white/10 bg-slate-950/75 text-white shadow-[0_20px_45px_rgba(0,0,0,0.25)]";
  const muted = isLightTheme ? "text-slate-500" : "text-slate-400";

  return (
    <section className={cn("relative overflow-hidden rounded-[1.4rem] border p-3.5 sm:p-4", surface)} aria-label="Tic-Tac-Toe game">
      <div className="pointer-events-none absolute -right-16 -top-16 h-36 w-36 rounded-full bg-[var(--app-accent)]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-14 h-36 w-36 rounded-full bg-[var(--app-cyan)]/10 blur-3xl" />

      <header className="relative flex items-start justify-between gap-3 px-1 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--app-accent)] to-[var(--app-cyan)] text-white shadow-lg shadow-[var(--app-accent)]/20">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--app-accent)]">ConvoCade</p>
            <h3 className="truncate text-base font-black tracking-tight">Tic-Tac-Toe</h3>
          </div>
        </div>
        <div className={cn("shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em]", isFinished ? "bg-amber-400/15 text-amber-500" : isMyTurn ? "bg-[var(--app-accent)]/12 text-[var(--app-accent)]" : isLightTheme ? "bg-slate-100 text-slate-500" : "bg-white/10 text-slate-300")}>
          {isFinished ? "Finished" : isMyTurn ? "Your turn" : "Live"}
        </div>
      </header>

      <div className="relative mb-3 flex items-center justify-between rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)]/55 px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg", myMark === "X" ? "bg-[var(--app-accent)]/12" : myMark === "O" ? "bg-[var(--app-cyan)]/12" : "bg-slate-500/10")}>
            <Mark value={myMark} small />
          </div>
          <div>
            <p className="text-xs font-bold">{status.label}</p>
            <p className={cn("text-[11px]", muted)}>{status.detail}</p>
          </div>
        </div>
        <div className={cn("flex items-center gap-1.5 text-[10px] font-semibold", muted)}>
          <span className="inline-flex items-center gap-1"><X className="h-3.5 w-3.5 text-[var(--app-accent)]" /> X</span>
          <span className="opacity-40">vs</span>
          <span className="inline-flex items-center gap-1"><Circle className="h-3.5 w-3.5 text-[var(--app-cyan)]" /> O</span>
        </div>
      </div>

      <div className="relative mx-auto aspect-square w-full max-w-[19rem] rounded-[1.35rem] bg-gradient-to-br from-[var(--app-accent)]/15 via-[var(--app-surface-muted)] to-[var(--app-cyan)]/15 p-2.5 shadow-inner sm:p-3">
        <div className="grid h-full grid-cols-3 grid-rows-3 gap-2 sm:gap-2.5">
          {game.board.map((cell, position) => {
            const playable = isMyTurn && !isFinished && cell === null;
            const winning = winningLine?.includes(position) ?? false;
            return (
              <button
                key={`${message.id}-${position}`}
                type="button"
                onClick={() => void handleMove(position)}
                disabled={!playable}
                aria-label={cell ? `Square ${position + 1}: ${cell}` : `Play square ${position + 1}`}
                className={cn(
                  "group relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border transition duration-200",
                  isLightTheme ? "border-slate-200 bg-white shadow-[0_8px_18px_rgba(15,23,42,0.06)]" : "border-white/10 bg-white/[0.06] shadow-[0_8px_18px_rgba(0,0,0,0.16)]",
                  playable && "cursor-pointer hover:-translate-y-0.5 hover:border-[var(--app-accent)]/50 hover:bg-[var(--app-accent)]/5 hover:shadow-lg",
                  !playable && !winning && "cursor-default",
                  winning && "border-[var(--app-accent)]/70 bg-[var(--app-accent)]/10 shadow-[0_0_24px_rgba(244,63,94,0.22)]",
                )}
              >
                {playable && <span className="absolute inset-3 rounded-lg border border-dashed border-[var(--app-accent)]/0 transition group-hover:border-[var(--app-accent)]/30" />}
                <Mark value={cell} />
              </button>
            );
          })}
        </div>
        {strikeLine && (
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" data-testid="tic-tac-toe-win-line">
            <line x1={strikeLine.x1} y1={strikeLine.y1} x2={strikeLine.x2} y2={strikeLine.y2} stroke="rgba(255,255,255,0.9)" strokeLinecap="round" strokeWidth="5" />
            <line x1={strikeLine.x1} y1={strikeLine.y1} x2={strikeLine.x2} y2={strikeLine.y2} stroke="var(--app-accent)" strokeLinecap="round" strokeWidth="2.2" />
          </svg>
        )}
      </div>

      <footer className="relative flex items-center justify-between gap-3 px-1 pt-3">
        <p className={cn("text-[11px]", muted)}>{isFinished ? "Start another round from the game menu." : isMyTurn ? "Make your move." : "The board updates live."}</p>
        <span className={cn("inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em]", muted)}><Trophy className="h-3.5 w-3.5" /> {game.winner === "draw" ? "Draw" : game.winner ? "Winner" : "In play"}</span>
      </footer>
    </section>
  );
}
