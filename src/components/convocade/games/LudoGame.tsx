import { useEffect, useMemo, useState } from "react";
import { Dices, Pause, Play, RotateCcw, Trophy, X } from "lucide-react";
import { cn } from "../../../utils/cn";
import type { GameFeedback } from "../feedback";

type Props = {
  feedback: GameFeedback;
  playMode: "computer" | "local" | "online";
  playerCount: number;
};

type Player = { name: string; color: "red" | "blue" | "green" | "yellow"; badge: string };
const PLAYERS: Player[] = [
  { name: "You", color: "red", badge: "Y" },
  { name: "Blue", color: "blue", badge: "B" },
  { name: "Green", color: "green", badge: "G" },
  { name: "Yellow", color: "yellow", badge: "Y" },
];
const START_OFFSETS = [0, 13, 26, 39];
const TRACK: Array<[number, number]> = [
  ...Array.from({ length: 15 }, (_, col) => [0, col] as [number, number]),
  ...Array.from({ length: 14 }, (_, row) => [row + 1, 14] as [number, number]),
  ...Array.from({ length: 15 }, (_, col) => [14, 13 - col] as [number, number]),
  ...Array.from({ length: 13 }, (_, row) => [13 - row, 0] as [number, number]),
];
const COLORS = {
  red: { solid: "#E5533D", soft: "#FBE4DF", ink: "#8B2F24" },
  blue: { solid: "#3179C6", soft: "#DFECFA", ink: "#1D4F87" },
  green: { solid: "#3E9D73", soft: "#E1F2E9", ink: "#226347" },
  yellow: { solid: "#F2A900", soft: "#FFF1C7", ink: "#8E6500" },
} as const;

function initialTokens(playerCount: number) {
  return Array.from({ length: playerCount }, () => [-1, -1, -1, -1]);
}

function tokenLabel(player: number, token: number) {
  return `${PLAYERS[player].name} token ${token + 1}`;
}

export default function LudoGame({ feedback, playMode, playerCount }: Props) {
  const players = useMemo(() => PLAYERS.slice(0, playerCount), [playerCount]);
  const [tokens, setTokens] = useState<number[][]>(() => initialTokens(playerCount));
  const [turn, setTurn] = useState(0);
  const [roll, setRoll] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [winner, setWinner] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);

  useEffect(() => {
    setTokens(initialTokens(playerCount));
    setTurn(0);
    setRoll(null);
    setWinner(null);
    setPaused(false);
  }, [playerCount]);

  const current = players[turn];
  const isComputerTurn = playMode === "computer" && turn > 0 && !winner && !paused;
  const validToken = (index: number) => {
    if (roll === null) return false;
    const position = tokens[turn][index];
    return (position === -1 && roll === 6) || (position >= 0 && position + roll <= 57);
  };

  const finishTurn = (rolled: number) => {
    if (rolled === 6) {
      setRoll(null);
      return;
    }
    setRoll(null);
    setTurn((value) => (value + 1) % players.length);
  };

  const moveToken = (index: number) => {
    if (winner !== null || paused || roll === null || !validToken(index)) return;
    const next = tokens.map((row) => [...row]);
    const position = next[turn][index];
    next[turn][index] = position === -1 ? 0 : position + roll;
    setTokens(next);
    feedback.playMove();
    const hasWon = next[turn].every((value) => value === 57);
    if (hasWon) {
      setWinner(turn);
      feedback.playWin();
      return;
    }
    finishTurn(roll);
  };

  const rollDice = () => {
    if (rolling || winner !== null || paused || roll !== null) return;
    setRolling(true);
    window.setTimeout(() => {
      const nextRoll = Math.floor(Math.random() * 6) + 1;
      setRoll(nextRoll);
      setRolling(false);
      feedback.playMove();
      const hasMove = tokens[turn].some((_, index) => {
        const position = tokens[turn][index];
        return (position === -1 && nextRoll === 6) || (position >= 0 && position + nextRoll <= 57);
      });
      if (!hasMove) window.setTimeout(() => finishTurn(nextRoll), 650);
    }, 220);
  };

  useEffect(() => {
    if (!isComputerTurn) return;
    const rollTimer = window.setTimeout(rollDice, 600);
    return () => window.clearTimeout(rollTimer);
  }, [isComputerTurn, turn]);

  useEffect(() => {
    if (!isComputerTurn || roll === null) return;
    const moveTimer = window.setTimeout(() => {
      const move = tokens[turn].findIndex((_, index) => validToken(index));
      if (move >= 0) moveToken(move);
    }, 700);
    return () => window.clearTimeout(moveTimer);
  }, [isComputerTurn, roll]);

  const reset = () => {
    setTokens(initialTokens(playerCount));
    setTurn(0);
    setRoll(null);
    setWinner(null);
    setPaused(false);
    feedback.playTap();
  };

  return (
    <div className="relative w-full max-w-[680px]">
      <div className="mb-3 flex items-center justify-between px-1">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-[var(--cc-table-muted)]">{playerCount} player race</p>
          <p className="cc-display mt-0.5 text-sm font-extrabold">{winner === null ? `${current.name}'s turn` : `${players[winner].name} wins the table`}</p>
        </div>
        <button type="button" onClick={() => setPaused(true)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border-2 border-[var(--cc-table-border)] bg-[var(--cc-table-card)] px-3 text-xs font-bold text-[var(--cc-table-text)]">
          <Pause className="h-4 w-4" /> Pause
        </button>
      </div>

      <div className="cc-card relative mx-auto h-[min(100%,calc(100dvh-170px))] aspect-square max-w-full overflow-hidden rounded-[26px] border-2 bg-[var(--cc-table-card)] p-2 sm:p-3">
        <div className="grid aspect-square grid-cols-15 grid-rows-15 overflow-hidden rounded-[20px] border-[6px] border-[#163F35] bg-[#FBFCF8]" style={{ gridTemplateColumns: "repeat(15, minmax(0, 1fr))", gridTemplateRows: "repeat(15, minmax(0, 1fr))" }}>
          {Array.from({ length: 225 }, (_, index) => {
            const row = Math.floor(index / 15);
            const col = index % 15;
            const trackIndex = TRACK.findIndex(([r, c]) => r === row && c === col);
            const homeIndex = row < 6 && col < 6 ? 0 : row < 6 && col > 8 ? 1 : row > 8 && col < 6 ? 2 : row > 8 && col > 8 ? 3 : -1;
            const isCross = row >= 5 && row <= 9 || col >= 5 && col <= 9;
            const occupant = trackIndex >= 0 ? tokens.flatMap((rowTokens, playerIndex) => rowTokens.map((position, tokenIndex) => ({ playerIndex, tokenIndex, position }))).find((token) => token.position >= 0 && token.position < 57 && (token.position + START_OFFSETS[token.playerIndex]) % 52 === trackIndex) : undefined;
            return <div key={index} className={cn("relative grid place-items-center border border-[#163F35]/[.06]", trackIndex >= 0 ? "bg-[#FBFCF8]" : isCross ? "bg-[#FBFCF8]" : homeIndex >= 0 ? "bg-[#EAF2E7]" : "bg-[#DDE9DF]")}>
              {homeIndex >= 0 && row % 2 === 1 && col % 2 === 1 ? <div className="h-[62%] w-[62%] rounded-full border-2 border-[#163F35]/10 bg-[#FBFCF8]" /> : null}
              {occupant ? <button type="button" onClick={() => occupant.playerIndex === turn && moveToken(occupant.tokenIndex)} aria-label={tokenLabel(occupant.playerIndex, occupant.tokenIndex)} className={cn("relative z-10 grid h-[82%] w-[82%] place-items-center rounded-full border-2 text-[clamp(.5rem,2.6vw,1rem)] font-black shadow-[0_2px_0_rgba(23,33,30,.25)] transition-transform", validToken(occupant.tokenIndex) && occupant.playerIndex === turn && "ring-2 ring-[#F2A900] ring-offset-1 hover:scale-110")} style={{ background: COLORS[players[occupant.playerIndex].color].solid, borderColor: COLORS[players[occupant.playerIndex].color].ink, color: "#FBFCF8" }}>{occupant.playerIndex + 1}</button> : null}
            </div>;
          })}
        </div>
        <div className="pointer-events-none absolute inset-0 grid place-items-center"><div className="grid h-[28%] w-[28%] place-items-center rounded-full border-4 border-[#F2A900] bg-[#163F35] text-center shadow-xl"><span className="cc-display text-[clamp(.65rem,3vw,1.2rem)] font-black text-[#FBFCF8]">LUDO</span></div></div>
      </div>

      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex flex-wrap gap-1.5">{players.map((player, index) => <span key={player.color} className={cn("inline-flex min-h-8 items-center gap-1.5 rounded-full border-2 px-2.5 text-[11px] font-bold", index === turn ? "border-[#F2A900] bg-[#163F35] text-[#FBFCF8]" : "border-[var(--cc-table-border)] bg-[var(--cc-table-card)] text-[var(--cc-table-muted)]")}><span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[player.color].solid }} />{player.name}</span>)}</div>
        <div className={cn("grid h-16 w-16 place-items-center rounded-2xl border-2 border-[#163F35] bg-[#FBFCF8] text-3xl font-black text-[#163F35] shadow-[0_4px_0_#C3D0C6]", rolling && "animate-bounce")}>{roll ?? <Dices className="h-7 w-7" />}</div>
        <div className="flex justify-end">{roll === null ? <button type="button" onClick={rollDice} disabled={rolling || winner !== null || paused || isComputerTurn} className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-[#163F35] px-4 text-sm font-extrabold text-[#FBFCF8] shadow-[0_5px_0_#0D2620] disabled:opacity-45"><Dices className="h-5 w-5" />Roll die</button> : <span className="max-w-[120px] text-right text-xs font-bold text-[var(--cc-table-muted)]">{tokens[turn].some((_, index) => validToken(index)) ? "Choose a highlighted token" : "No move · next turn"}</span>}</div>
      </div>

      {paused ? <div className="absolute inset-0 z-20 grid place-items-center rounded-[26px] bg-[#163F35]/55 p-4 backdrop-blur-sm"><div className="cc-card w-full max-w-xs rounded-[24px] p-5 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#F2A900] text-[#17211E]"><Pause className="h-6 w-6" /></div><h3 className="cc-display mt-3 text-2xl font-black">Table paused</h3><p className="mt-1 text-sm text-[var(--cc-table-muted)]">Take a breath. Your tokens are waiting.</p><button type="button" onClick={() => setPaused(false)} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#163F35] text-sm font-extrabold text-[#FBFCF8]"><Play className="h-4 w-4 fill-current" />Resume game</button></div></div> : null}
      {winner !== null ? <div className="absolute inset-0 z-20 grid place-items-center rounded-[26px] bg-[#163F35]/55 p-4 backdrop-blur-sm"><div className="cc-card w-full max-w-xs rounded-[24px] p-5 text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#F2A900] text-[#17211E]"><Trophy className="h-7 w-7" /></div><p className="mt-3 text-xs font-bold uppercase tracking-[.15em] text-[var(--cc-table-muted)]">Race complete</p><h3 className="cc-display mt-1 text-3xl font-black">{players[winner].name} wins!</h3><p className="mt-1 text-sm text-[var(--cc-table-muted)]">All four tokens made it home.</p><button type="button" onClick={reset} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#163F35] text-sm font-extrabold text-[#FBFCF8]"><RotateCcw className="h-4 w-4" />Rematch</button></div></div> : null}
    </div>
  );
}
