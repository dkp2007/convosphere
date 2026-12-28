export type ConvoCadeCoreGameId = "chess" | "tictactoe" | "drawguess" | "wordclash" | "ludo" | "colourclash" | "truthordare" | "snakes" | "connect4" | "dotsboxes" | "memorymatch";
export type ConvoCadePlayMode = "computer" | "local" | "online";
export type ConvoCadeDifficulty = "easy" | "medium" | "hard";
export type ConvoCadeScreen = "lobby" | "setup" | "game" | "result";
export type ConvoCadeConnectionState = "connected" | "waiting" | "opponent-left" | "reconnecting";

export type ConvoCadePlayerInfo = {
  id: string;
  name: string;
  avatarUrl?: string;
  badge?: string;
  isComputer?: boolean;
};

export type ConvoCadeResult = {
  outcome: "win" | "loss" | "draw";
  headline: string;
  subline: string;
  scores: Array<{ label: string; value: string | number; highlight?: boolean }>;
  durationSeconds?: number;
  movesCount?: number;
};

export type ConvoCadeActiveSession = {
  gameId: ConvoCadeCoreGameId;
  mode: ConvoCadePlayMode;
  difficulty: ConvoCadeDifficulty;
  opponentName: string;
  opponentChatId?: string;
  savedLabel: string;
  updatedAt: number;
};
