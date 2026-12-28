import type { LucideIcon } from "lucide-react";
import {
  Crown,
  Dices,
  HeartHandshake,
  Grid3x3,
  Layers3,
  Paintbrush,
  Route,
  SpellCheck,
  Trophy,
} from "lucide-react";
import type { ChatSummary } from "../../lib/appTypes";
import type { ConvoCadeCoreGameId } from "./types";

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
  id: ConvoCadeCoreGameId;
  title: string;
  tagline: string;
  description: string;
  objectLabel: string;
  players: string;
  category: string;
  status: string;
  duration: string;
  icon: LucideIcon;
  accent: string;
  accentRgb: string;
  rules: string[];
  lobbyMode: "direct" | "group" | "any";
  chatLive: boolean;
};

export const gameLibrary: readonly ConvoCadeGame[] = [
  {
    id: "chess",
    title: "Chess",
    tagline: "Classic wooden board",
    description: "Clear Staunton pieces on warm wood grain. Drag or tap to move.",
    objectLabel: "Wooden board",
    players: "2 players",
    category: "Strategy",
    status: "Ready",
    duration: "5–15 min",
    icon: Crown,
    accent: "#163F35",
    accentRgb: "22 63 53",
    rules: [
      "Drag or tap a piece, then pick a highlighted square.",
      "Protect your king — castling, en passant, and promotion are supported.",
      "Checkmate your opponent to win the table.",
    ],
    lobbyMode: "direct",
    chatLive: true,
  },
  {
    id: "tictactoe",
    title: "Tic-Tac-Toe",
    tagline: "Chalk on slate",
    description: "Quick three-in-a-row duels drawn in chalk on a green slate board.",
    objectLabel: "Slate board",
    players: "2 players",
    category: "Quick",
    status: "Fast",
    duration: "1–2 min",
    icon: Grid3x3,
    accent: "#F2A900",
    accentRgb: "242 169 0",
    rules: [
      "Take turns placing chalk X and O marks.",
      "Line up three horizontally, vertically, or diagonally.",
      "Full board with no line is a draw.",
    ],
    lobbyMode: "direct",
    chatLive: true,
  },
  {
    id: "drawguess",
    title: "Draw & Guess",
    tagline: "Paper sketchbook",
    description: "Sketch prompts on dotted paper while friends race to guess the word.",
    objectLabel: "Sketchbook",
    players: "2–8 players",
    category: "Party",
    status: "Creative",
    duration: "3–5 min",
    icon: Paintbrush,
    accent: "#E5533D",
    accentRgb: "229 83 61",
    rules: [
      "Peek at your secret prompt and sketch it on the sketchbook.",
      "Use colors, brush size, eraser, or undo any stroke.",
      "Guess the word before the timer runs out to score.",
    ],
    lobbyMode: "group",
    chatLive: true,
  },
  {
    id: "wordclash",
    title: "Word Clash",
    tagline: "Chunky letter tiles",
    description: "Crack the hidden five-letter word in six tries with tactile tiles.",
    objectLabel: "Letter tiles",
    players: "1–2 players",
    category: "Word",
    status: "Duel",
    duration: "2–4 min",
    icon: SpellCheck,
    accent: "#163F35",
    accentRgb: "22 63 53",
    rules: [
      "Guess a valid five-letter word in six tries.",
      "Green = right spot, marigold = in word, slate = not in word.",
      "Solve faster with fewer guesses to take the crown.",
    ],
    lobbyMode: "any",
    chatLive: true,
  },
  {
    id: "ludo",
    title: "Ludo",
    tagline: "Race your tokens home",
    description: "A bright tabletop race where every six gets you moving.",
    objectLabel: "Token board",
    players: "2–4 players",
    category: "Race",
    status: "New",
    duration: "8–15 min",
    icon: Dices,
    accent: "#E5533D",
    accentRgb: "229 83 61",
    rules: ["Roll the die, then move one matching token.", "Roll a six to leave home and take another turn.", "Bring all four tokens around the track first to win."],
    lobbyMode: "any",
    chatLive: true,
  },
  {
    id: "colourclash",
    title: "Colour Clash",
    tagline: "Shed your hand first",
    description: "An original colour-shedding card game full of reverses, swaps and surprises.",
    objectLabel: "Card table",
    players: "2–4 players",
    category: "Cards",
    status: "New",
    duration: "5–10 min",
    icon: Layers3,
    accent: "#F2A900",
    accentRgb: "242 169 0",
    rules: ["Match the colour or symbol on the centre card.", "Action cards can reverse, skip or draw.", "The first player to shed every card wins the round."],
    lobbyMode: "any",
    chatLive: true,
  },
  {
    id: "truthordare",
    title: "Truth or Dare",
    tagline: "Friendly prompt cards",
    description: "Low-pressure prompts for laughs, stories and quick group turns.",
    objectLabel: "Prompt deck",
    players: "2–8 players",
    category: "Party",
    status: "New",
    duration: "5–20 min",
    icon: HeartHandshake,
    accent: "#E5533D",
    accentRgb: "229 83 61",
    rules: ["Choose Truth or Dare, then reveal a friendly prompt.", "Skip any prompt without explanation.", "Report a prompt that does not belong in the pack."],
    lobbyMode: "any",
    chatLive: true,
  },
  {
    id: "snakes",
    title: "Snakes & Ladders",
    tagline: "Climb up, slide down",
    description: "A cheerful luck-and-ladders race with a satisfying roll every turn.",
    objectLabel: "Race board",
    players: "2–4 players",
    category: "Race",
    status: "New",
    duration: "5–12 min",
    icon: Route,
    accent: "#163F35",
    accentRgb: "22 63 53",
    rules: ["Roll and move your marker forward.", "Ladders lift you up; snakes slide you down.", "Reach the final square to win."],
    lobbyMode: "any",
    chatLive: true,
  },
  {
    id: "connect4",
    title: "Four in a Row",
    tagline: "Drop, block, connect",
    description: "Chunky counters and quick tactics on a bright vertical grid.",
    objectLabel: "Counter grid",
    players: "2 players",
    category: "Strategy",
    status: "New",
    duration: "3–6 min",
    icon: Grid3x3,
    accent: "#F2A900",
    accentRgb: "242 169 0",
    rules: ["Drop one counter into any open column.", "Connect four horizontally, vertically or diagonally.", "Block the other player before they connect."],
    lobbyMode: "direct",
    chatLive: true,
  },
  {
    id: "dotsboxes",
    title: "Dots & Boxes",
    tagline: "Claim the little squares",
    description: "Draw one line at a time and turn a careful grid into your territory.",
    objectLabel: "Ink grid",
    players: "2 players",
    category: "Strategy",
    status: "New",
    duration: "5–10 min",
    icon: Grid3x3,
    accent: "#163F35",
    accentRgb: "22 63 53",
    rules: ["Draw one edge between two neighbouring dots.", "Complete a box to claim it and play again.", "The player with the most boxes wins."],
    lobbyMode: "direct",
    chatLive: true,
  },
  {
    id: "memorymatch",
    title: "Memory Match",
    tagline: "Flip, remember, pair",
    description: "A calm illustrated card flip game with bright original symbols.",
    objectLabel: "Card deck",
    players: "1–4 players",
    category: "Memory",
    status: "New",
    duration: "3–8 min",
    icon: Trophy,
    accent: "#E5533D",
    accentRgb: "229 83 61",
    rules: ["Flip two cards on your turn.", "Keep a matching pair and score a point.", "The highest score when the deck is clear wins."],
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
    .slice(0, 6);
}

export function getPendingGameInvites(chats: ChatSummary[]) {
  return chats
    .filter((chat) => {
      const preview = (chat.lastMessagePreview || "").toLowerCase();
      return (
        preview.includes("game") ||
        preview.includes("chess") ||
        preview.includes("tic-tac") ||
        preview.includes("word clash") ||
        preview.includes("draw") ||
        preview.includes("challenge")
      );
    })
    .slice(0, 4);
}
