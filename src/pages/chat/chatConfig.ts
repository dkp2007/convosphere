import type { ComponentType } from "react";
import {
  BookImage,
  Gamepad2,
  MessageSquareText,
  PhoneCall,
  Settings2,
  Users2,
} from "lucide-react";
import { DEFAULT_CHAT_THEME_ID } from "../../lib/chatThemes";
import type { TabType } from "../../lib/appTypes";

export type ChatTabDefinition = {
  id: TabType;
  label: string;
  icon: ComponentType<{ className?: string }>;
};

export const DEFAULT_CHAT_PREFERENCES = {
  themeId: DEFAULT_CHAT_THEME_ID,
  backgroundImageStorageId: null,
  backgroundImageUrl: "",
  notificationTone: null,
  ringtoneTone: null,
  isArchived: false,
  isLocked: false,
  isPinned: false,
} as const;

export const tabs: ChatTabDefinition[] = [
  { id: "chats", label: "Chats", icon: MessageSquareText },
  { id: "calls", label: "Calls", icon: PhoneCall },
  { id: "friends", label: "Friends", icon: Users2 },
  { id: "stories", label: "Status", icon: BookImage },
  { id: "features", label: "ConvoCade", icon: Gamepad2 },
  { id: "settings", label: "Settings", icon: Settings2 },
];

export const mobileTabs = tabs;
export const desktopRailTabs = tabs.filter((tab) => tab.id !== "settings");

export const ENABLE_LEGACY_FEATURES_PANEL =
  import.meta.env.VITE_ENABLE_LEGACY_FEATURES_PANEL === "true";

export const COMPOSER_EMOJIS = [
  "\u{1F600}",
  "\u{1F602}",
  "\u{1F979}",
  "\u{1F60D}",
  "\u{1F525}",
  "\u{1F389}",
  "\u{1F64F}",
  "\u{1F44D}",
  "\u2764\uFE0F",
  "\u{1F62E}",
  "\u{1F62D}",
  "\u2728",
  "\u{1F91D}",
  "\u{1F60E}",
  "\u{1F4AF}",
  "\u{1F319}",
];

export const MESSAGE_REACTION_OPTIONS = [
  "\u2764\uFE0F",
  "\u{1F602}",
  "\u{1F44D}",
  "\u{1F525}",
  "\u{1F62D}",
  "\u{1F62E}",
  "\u{1F44F}",
  "\u{1F389}",
  "\u{1F64F}",
  "\u{1F60D}",
  "\u{1F4AF}",
  "\u{1F91D}",
];

export const gameLibrary = [
  {
    id: "tictactoe",
    title: "Tic-Tac-Toe",
    players: "2 players",
    category: "Quick Match",
    icon: "\u274C\u2B55",
    color: "from-blue-500/20 to-blue-900/20",
    border: "border-blue-500/30",
    glow: "rgba(59, 130, 246, 0.35)",
    description:
      "The classic game of Xs and Os. Challenge a friend to a quick best-of-three match directly in your chat.",
  },
  {
    id: "drawguess",
    title: "Draw & Guess",
    players: "2-8 players",
    category: "Party Game",
    icon: "\u{1F3A8}",
    color: "from-pink-500/20 to-pink-900/20",
    border: "border-pink-500/30",
    glow: "rgba(236, 72, 153, 0.35)",
    description:
      "One person draws, everyone else guesses! The perfect icebreaker for group chats.",
  },
  {
    id: "wordle",
    title: "Word Clash",
    players: "2 players",
    category: "Brain Teaser",
    icon: "\u{1F9E0}",
    color: "from-emerald-500/20 to-emerald-900/20",
    border: "border-emerald-500/30",
    glow: "rgba(16, 185, 129, 0.35)",
    description:
      "Guess the hidden word in 6 tries. Compete live to see who solves it fastest.",
  },
  {
    id: "chess",
    title: "Chess",
    players: "2 players",
    category: "Strategy",
    icon: "\u265F\uFE0F",
    color: "from-amber-500/20 to-amber-900/20",
    border: "border-amber-500/30",
    glow: "rgba(245, 158, 11, 0.35)",
    description:
      "A slow-paced, asynchronous game of Chess. Take your time, make a move, and we will notify them.",
  },
] as const;
