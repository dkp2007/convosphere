import { memo, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import {
  Circle,
  Dices,
  Maximize2,
  Minimize2,
  Minus,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import type { ConvoCadeGameId } from "../../lib/appTypes";
import type { ConvoCadePlayMode } from "./ConvoCadeDetail";
import { cn } from "../../utils/cn";
import "./GamePlayground.module.css";

type Props = {
  gameId: ConvoCadeGameId;
  onMinimize: () => void;
  onClose: () => void;
  shellStyle?: CSSProperties;
  themeMode?: "light" | "dark";
  playMode?: ConvoCadePlayMode;
};

type Cell = "X" | "O" | null;
type Winner = "X" | "O" | "draw" | null;

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

const GAME_META: Record<ConvoCadeGameId, { title: string; subtitle: string; accent: string }> = {
  tictactoe: { title: "Tic-Tac-Toe", subtitle: "Three in a row", accent: "#29c5d8" },
  connect4: { title: "Connect 4", subtitle: "Drop four in a row", accent: "#f59e0b" },
  wordclash: { title: "Word Clash", subtitle: "Find the hidden word", accent: "#8b5cf6" },
  chess: { title: "Chess", subtitle: "Make your move", accent: "#10b981" },
  ludo: { title: "Ludo", subtitle: "Race your tokens home", accent: "#ef4444" },
  snakes: { title: "Snakes & Ladders", subtitle: "Climb up, slide down", accent: "#22c55e" },
  drawguess: { title: "Draw Guess", subtitle: "Sketch and guess", accent: "#ec4899" },
  uno: { title: "UNO", subtitle: "Match the color or number", accent: "#3b82f6" },
};

function getWinner(board: Cell[]): Winner {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  }
  return board.every(Boolean) ? "draw" : null;
}

function availableMoves(board: Cell[]) {
  return board.reduce<number[]>((moves, cell, index) => {
    if (!cell) moves.push(index);
    return moves;
  }, []);
}

function minimax(board: Cell[], maximizing: boolean): number {
  const winner = getWinner(board);
  if (winner === "O") return 10;
  if (winner === "X") return -10;
  if (winner === "draw") return 0;

  const moves = availableMoves(board);
  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      board[move] = "O";
      best = Math.max(best, minimax(board, false));
      board[move] = null;
    }
    return best;
  }

  let best = Infinity;
  for (const move of moves) {
    board[move] = "X";
    best = Math.min(best, minimax(board, true));
    board[move] = null;
  }
  return best;
}

function chooseComputerMove(board: Cell[]) {
  const moves = availableMoves(board);
  if (!moves.length) return -1;
  let bestScore = -Infinity;
  let bestMove = moves[0];
  for (const move of moves) {
    board[move] = "O";
    const score = minimax(board, false);
    board[move] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  return bestMove;
}

function WindowButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center text-app-muted transition hover:bg-app-soft hover:text-app active:scale-95"
    >
      {children}
    </button>
  );
}

function TicTacToeGame({ playMode, onReset }: { playMode: ConvoCadePlayMode; onReset: () => void }) {
  const [board, setBoard] = useState<Cell[]>(() => Array<Cell>(9).fill(null));
  const [turn, setTurn] = useState<Cell>("X");
  const [winner, setWinner] = useState<Winner>(null);
  const [thinking, setThinking] = useState(false);
  const [lastMove, setLastMove] = useState<number | null>(null);

  const isComputerTurn = playMode === "computer" && turn === "O" && !winner;

  useEffect(() => {
    if (!isComputerTurn) return;
    setThinking(true);
    const timer = window.setTimeout(() => {
      const next = [...board];
      const move = chooseComputerMove(next);
      if (move < 0) {
        setThinking(false);
        return;
      }
      next[move] = "O";
      const nextWinner = getWinner(next);
      setBoard(next);
      setLastMove(move);
      setWinner(nextWinner);
      setTurn(nextWinner ? null : "X");
      setThinking(false);
    }, 360);
    return () => window.clearTimeout(timer);
  }, [board, isComputerTurn]);

  useEffect(() => {
    setBoard(Array<Cell>(9).fill(null));
    setTurn("X");
    setWinner(null);
    setThinking(false);
    setLastMove(null);
  }, [playMode]);

  const reset = () => {
    setBoard(Array<Cell>(9).fill(null));
    setTurn("X");
    setWinner(null);
    setThinking(false);
    setLastMove(null);
    onReset();
  };

  const play = (index: number) => {
    if (board[index] || winner || thinking || isComputerTurn) return;
    const next = [...board];
    next[index] = turn;
    const nextWinner = getWinner(next);
    setBoard(next);
    setLastMove(index);
    setWinner(nextWinner);
    setTurn(nextWinner ? null : turn === "X" ? "O" : "X");
  };

  const status = winner === "draw"
    ? "Round draw"
    : winner === "X"
      ? playMode === "computer" ? "You win" : "X wins"
      : winner === "O"
        ? playMode === "computer" ? "Computer wins" : "O wins"
        : thinking
          ? "Computer is thinking…"
          : playMode === "computer"
            ? turn === "X" ? "Your turn" : "Computer's turn"
            : turn === "X" ? "X's turn" : "O's turn";

  const modeLabel = playMode === "computer" ? "Computer" : playMode === "online" ? "Online" : "Two players";

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-auto px-4 py-6 sm:gap-7 sm:px-8 sm:py-10">
      <div className="flex w-full max-w-[620px] items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-app-muted">{modeLabel}</p>
          <p className="mt-1 text-lg font-semibold text-app">{status}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-app-muted">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-cyan-500/10 font-black text-cyan-500">X</span>
          <span className="text-app-muted">vs</span>
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-red-500/10 font-black text-red-500">O</span>
        </div>
      </div>

      <div className="relative w-full max-w-[620px]">
        <div className="grid aspect-square w-full grid-cols-3 gap-2 rounded-3xl bg-app-soft p-2 shadow-[0_18px_60px_rgba(37,99,235,0.12)] sm:gap-3 sm:p-3">
          {board.map((cell, index) => (
            <button
              type="button"
              key={index}
              onClick={() => play(index)}
              disabled={Boolean(cell) || Boolean(winner) || thinking || isComputerTurn}
              aria-label={`Cell ${index + 1}${cell ? `, ${cell}` : ""}`}
              className={cn(
                "grid aspect-square min-h-0 place-items-center rounded-2xl bg-app transition duration-150 hover:bg-panel-soft active:scale-[0.98] disabled:cursor-default",
                lastMove === index && "ring-2 ring-cyan-400/60 ring-offset-2 ring-offset-[var(--app-bg)]",
                !cell && !winner && !thinking && !isComputerTurn && "cursor-pointer",
              )}
            >
              {cell === "X" ? <span className="text-[clamp(3.5rem,12vw,7rem)] font-black leading-none text-cyan-500">X</span> : null}
              {cell === "O" ? <Circle className="h-[clamp(3.1rem,10vw,6.5rem)] w-[clamp(3.1rem,10vw,6.5rem)] stroke-[2.4] text-red-500" /> : null}
            </button>
          ))}
        </div>
        {thinking ? <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-3xl bg-app/25 backdrop-blur-[1px]"><span className="rounded-full bg-panel px-4 py-2 text-sm font-medium text-app shadow-lg">Thinking…</span></div> : null}
      </div>

      <div className="flex items-center gap-2">
        <button type="button" onClick={reset} className="inline-flex h-10 items-center gap-2 rounded-xl bg-panel-soft px-4 text-sm font-medium text-app-muted transition hover:bg-app-soft hover:text-app active:scale-95">
          <RotateCcw className="h-4 w-4" />
          New round
        </button>
        <div className="hidden items-center gap-2 px-3 text-xs text-app-muted sm:flex"><Sparkles className="h-3.5 w-3.5 text-cyan-500" />Best move computer</div>
      </div>
    </div>
  );
}

function OtherGame({ gameId, onReset }: { gameId: ConvoCadeGameId; onReset: () => void }) {
  const meta = GAME_META[gameId];
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-10 text-center">
      <div className="grid h-20 w-20 place-items-center rounded-3xl bg-app-soft text-3xl" style={{ color: meta.accent }}><Dices className="h-10 w-10" /></div>
      <p className="mt-5 text-xl font-semibold text-app">{meta.title}</p>
      <p className="mt-1 text-sm text-app-muted">{meta.subtitle}</p>
      <p className="mt-6 max-w-sm text-sm leading-6 text-app-muted">This game window is ready. Start a fresh round when you want to play.</p>
      <button type="button" onClick={onReset} className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-app px-4 text-sm font-semibold text-app-invert transition hover:opacity-90 active:scale-95"><Play className="h-4 w-4" />Start round</button>
    </div>
  );
}

function GamePlayground({ gameId, onMinimize, onClose, shellStyle, themeMode = "light", playMode = "computer" }: Props) {
  const meta = useMemo(() => GAME_META[gameId], [gameId]);
  const [maximized, setMaximized] = useState(true);
  const [roundKey, setRoundKey] = useState(0);
  const reset = () => setRoundKey((value) => value + 1);

  return (
    <div
      className={cn(
        "fixed z-[1000] flex min-h-0 flex-col overflow-hidden bg-[var(--app-bg)] text-app transition-[inset,width,height,border-radius] duration-200",
        maximized ? "inset-0 h-[100dvh] w-screen" : "inset-4 h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] rounded-2xl border border-app shadow-2xl",
      )}
      data-convocade-theme={themeMode}
      data-game-visual={gameId}
      style={shellStyle}
    >
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-app bg-panel px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: meta.accent }} />
          <span className="truncate text-sm font-semibold text-app">{meta.title}</span>
        </div>
        <div className="flex items-center">
          <WindowButton label="Minimize game" onClick={onMinimize}><Minus className="h-4 w-4" /></WindowButton>
          <WindowButton label={maximized ? "Restore game" : "Maximize game"} onClick={() => setMaximized((value) => !value)}>{maximized ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</WindowButton>
          <WindowButton label="Close game" onClick={onClose}><X className="h-4 w-4" /></WindowButton>
        </div>
      </header>
      {gameId === "tictactoe" ? <TicTacToeGame key={roundKey} playMode={playMode} onReset={reset} /> : <OtherGame key={roundKey} gameId={gameId} onReset={reset} />}
    </div>
  );
}

export default memo(GamePlayground);
