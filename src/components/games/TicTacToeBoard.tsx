import { useMemo } from "react";
import { Circle, Sparkles, Trophy, X } from "lucide-react";
import toast from "react-hot-toast";
import { useMutation } from "../../lib/supabaseBackend";
import { api } from "../../lib/supabaseApi";
import { useAuthContext } from "../../contexts/AuthContext";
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
  if (value === "X") return <X aria-label="X" className={cn("text-primary", small ? "h-4 w-4" : "h-10 w-10 sm:h-12 sm:w-12")} strokeWidth={2.8} />;
  if (value === "O") return <Circle aria-label="O" className={cn("text-danger", small ? "h-4 w-4" : "h-9 w-9 sm:h-11 sm:w-11")} strokeWidth={2.8} />;
  return null;
}

export default function TicTacToeBoard({ message, game }: TicTacToeBoardProps) {
  const { sessionToken, user } = useAuthContext();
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

  return (
    <section className="relative overflow-hidden rounded-[1.4rem] border border-border bg-surface p-3.5 text-foreground shadow-[var(--app-shadow)] sm:p-4" aria-label="Tic-Tac-Toe game">
      <header className="relative flex items-start justify-between gap-3 px-1 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">ConvoCade</p>
            <h3 className="truncate text-base font-black tracking-tight text-foreground">Tic-Tac-Toe</h3>
          </div>
        </div>
        <div
          className={cn(
            "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em]",
            isFinished
              ? "bg-accent text-accent-foreground"
              : isMyTurn
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-raised text-muted"
          )}
        >
          {isFinished ? "Finished" : isMyTurn ? "Your turn" : "Live"}
        </div>
      </header>

      <div className="relative mb-3 flex items-center justify-between rounded-xl border border-border bg-raised px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface">
            <Mark value={myMark} small />
          </div>
          <div>
            <p className="text-xs font-bold text-foreground">{status.label}</p>
            <p className="text-[11px] text-muted">{status.detail}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-muted">
          <span className="inline-flex items-center gap-1"><X className="h-3.5 w-3.5 text-primary" /> X</span>
          <span className="opacity-50">vs</span>
          <span className="inline-flex items-center gap-1"><Circle className="h-3.5 w-3.5 text-danger" /> O</span>
        </div>
      </div>

      <div className="relative mx-auto aspect-square w-full max-w-[19rem] rounded-[1.35rem] border border-border bg-raised p-2.5 sm:p-3">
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
                  "group relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-border bg-surface transition-[transform,opacity] duration-150",
                  playable && "cursor-pointer hover:-translate-y-0.5 hover:border-primary",
                  !playable && !winning && "cursor-default",
                  winning && "border-accent ring-2 ring-accent",
                )}
              >
                <Mark value={cell} />
              </button>
            );
          })}
        </div>
        {strikeLine && (
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" data-testid="tic-tac-toe-win-line">
            <line x1={strikeLine.x1} y1={strikeLine.y1} x2={strikeLine.x2} y2={strikeLine.y2} stroke="var(--surface)" strokeLinecap="round" strokeWidth="5" />
            <line x1={strikeLine.x1} y1={strikeLine.y1} x2={strikeLine.x2} y2={strikeLine.y2} stroke="var(--accent)" strokeLinecap="round" strokeWidth="2.4" />
          </svg>
        )}
      </div>

      <footer className="relative flex items-center justify-between gap-3 px-1 pt-3 text-muted">
        <p className="text-[11px]">{isFinished ? "Start another round from the game menu." : isMyTurn ? "Make your move." : "The board updates live."}</p>
        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em]"><Trophy className="h-3.5 w-3.5" /> {game.winner === "draw" ? "Draw" : game.winner ? "Winner" : "In play"}</span>
      </footer>
    </section>
  );
}
