import type { LucideIcon } from "lucide-react";
import {
  Badge,
  Columns3,
  Crown,
  Dices,
  Grid3x3,
  Paintbrush,
  Route,
  SpellCheck,
} from "lucide-react";
import type { ChatSummary } from "../../lib/appTypes";

export type ConvoCadeGameId =
  | "tictactoe"
  | "connect4"
  | "wordclash"
  | "chess"
  | "ludo"
  | "snakes"
  | "drawguess"
  | "uno";

export type ConvoCadeGame = {
  id: ConvoCadeGameId;
  title: string;
  description: string;
  players: string;
  category: string;
  status: string;
  icon: LucideIcon;
  accent: string;
  accentRgb: string;
  color: string;
  border: string;
  glow: string;
  rules: string[];
  lobbyMode: "direct" | "group" | "any";
  chatLive: boolean;
};

export const gameLibrary: readonly ConvoCadeGame[] = [
  {
    id: "tictactoe",
    title: "Tic-Tac-Toe",
    description: "Short tactical rounds with a clean three-in-row board.",
    players: "2",
    category: "Quick",
    status: "Fast",
    icon: Grid3x3,
    accent: "#ec5b6d",
    accentRgb: "236 91 109",
    color: "from-red-500/20 to-emerald-900/20",
    border: "border-red-500/30",
    glow: "rgba(229, 9, 20, 0.34)",
    rules: ["Take turns.", "Make three in a row.", "Filled board is a draw."],
    lobbyMode: "direct",
    chatLive: true,
  },
  {
    id: "connect4",
    title: "Connect 4",
    description: "Column drops, live turns, and a focused strategy board.",
    players: "2",
    category: "Strategy",
    status: "Online",
    icon: Columns3,
    accent: "#2563eb",
    accentRgb: "37 99 235",
    color: "from-blue-500/20 to-slate-900/20",
    border: "border-blue-500/30",
    glow: "rgba(59, 130, 246, 0.3)",
    rules: ["Drop a disc.", "Stack from bottom.", "Connect four first."],
    lobbyMode: "direct",
    chatLive: true,
  },
  {
    id: "wordclash",
    title: "Word Clash",
    description: "A quick vocabulary duel with timer pressure and combos.",
    players: "2",
    category: "Word",
    status: "Duel",
    icon: SpellCheck,
    accent: "#3b82f6",
    accentRgb: "59 130 246",
    color: "from-emerald-500/20 to-emerald-900/20",
    border: "border-emerald-500/30",
    glow: "rgba(16, 185, 129, 0.3)",
    rules: ["Guess five letters.", "Green is exact.", "Six tries."],
    lobbyMode: "direct",
    chatLive: true,
  },
  {
    id: "chess",
    title: "Chess",
    description: "Classic move-by-move strategy with analysis tools.",
    players: "2",
    category: "Classic",
    status: "Classic",
    icon: Crown,
    accent: "#b9852f",
    accentRgb: "185 133 47",
    color: "from-zinc-500/20 to-slate-950/20",
    border: "border-zinc-400/30",
    glow: "rgba(148, 163, 184, 0.32)",
    rules: ["Legal moves only.", "Protect the king.", "Checkmate wins."],
    lobbyMode: "direct",
    chatLive: true,
  },
  {
    id: "ludo",
    title: "Ludo",
    description: "A polished social board with dice turns and token races.",
    players: "2-4",
    category: "Board",
    status: "Party",
    icon: Dices,
    accent: "#ef4444",
    accentRgb: "239 68 68",
    color: "from-yellow-400/20 to-red-900/20",
    border: "border-yellow-400/30",
    glow: "rgba(250, 204, 21, 0.28)",
    rules: ["Six opens base.", "Move tokens home.", "Capture on same tile."],
    lobbyMode: "group",
    chatLive: true,
  },
  {
    id: "snakes",
    title: "Snakes & Ladders",
    description: "Dice movement, playful board paths, ladders, and slides.",
    players: "2-4",
    category: "Luck",
    status: "Casual",
    icon: Route,
    accent: "#f97316",
    accentRgb: "249 115 22",
    color: "from-sky-400/20 to-orange-500/20",
    border: "border-orange-300/40",
    glow: "rgba(251, 146, 60, 0.28)",
    rules: ["Roll to move.", "Ladders climb.", "Snakes slide."],
    lobbyMode: "group",
    chatLive: true,
  },
  {
    id: "drawguess",
    title: "Draw Guess",
    description: "Sketch, guess, and score in a compact party room.",
    players: "2-8",
    category: "Party",
    status: "Live",
    icon: Paintbrush,
    accent: "#ec4899",
    accentRgb: "236 72 153",
    color: "from-pink-400/20 to-sky-400/20",
    border: "border-pink-300/40",
    glow: "rgba(236, 72, 153, 0.28)",
    rules: ["One draws.", "Guess fast.", "Correct word scores."],
    lobbyMode: "group",
    chatLive: true,
  },
  {
    id: "uno",
    title: "UNO",
    description: "Fast color matching with action cards and social table flow.",
    players: "2-4",
    category: "Cards",
    status: "Neon",
    icon: Badge,
    accent: "#ef4444",
    accentRgb: "239 68 68",
    color: "from-red-500/20 to-blue-500/20",
    border: "border-red-400/40",
    glow: "rgba(239, 68, 68, 0.34)",
    rules: ["Match color or value.", "Use action cards.", "Empty hand wins."],
    lobbyMode: "any",
    chatLive: true,
  },
];

export function getAvailableGameLobbies(chats: ChatSummary[], game: ConvoCadeGame) {
  return chats
    .filter((chat) => {
      if (game.lobbyMode === "direct") return !chat.isGroup;
      if (game.lobbyMode === "group") return chat.isGroup;
      return true;
    })
    .slice(0, 5);
}
