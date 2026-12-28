import { lazy, Suspense, useState, type CSSProperties } from "react";
import { Loader2 } from "lucide-react";
import type { ChatSummary, UserProfile } from "../../lib/appTypes";
import { cn } from "../../utils/cn";
import type { ConvoCadeGame } from "./data";

const GamePlayground = lazy(() => import("./GamePlayground"));

export type ConvoCadePlayMode = "computer" | "local" | "online";

type Props = {
  game: ConvoCadeGame;
  lobbies: ChatSummary[];
  user: UserProfile;
  gameShellStyle: CSSProperties;
  gameShellTheme: "light" | "dark";
  isGameOpen: boolean;
  playMode: ConvoCadePlayMode;
  onPlayModeChange: (mode: ConvoCadePlayMode) => void;
  onOpenLobby: (chatId: string, gameId: string, title: string, gameTitle: string) => void;
  onStartGame: () => void;
  onMinimizeGame: () => void;
  onCloseGame: () => void;
};

const modes: Array<{ id: ConvoCadePlayMode; label: string }> = [
  { id: "computer", label: "Computer" },
  { id: "local", label: "Two players" },
  { id: "online", label: "Online" },
];

export default function ConvoCadeDetail({ game, lobbies, user, gameShellStyle, gameShellTheme, isGameOpen, playMode, onPlayModeChange, onOpenLobby, onStartGame, onMinimizeGame, onCloseGame }: Props) {
  const Icon = game.icon;
  const lobby = lobbies[0];
  const title = lobby?.isGroup ? lobby.name : lobby?.participants.find((participant) => participant.userId !== user.id)?.displayName;
  const [playerCount, setPlayerCount] = useState(2);

  if (isGameOpen) {
    return (
      <Suspense
        fallback={
          <div className="fixed inset-0 z-[1000] grid place-items-center bg-background text-muted">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        }
      >
        <GamePlayground
          key={game.id}
          gameId={game.id}
          onMinimize={onMinimizeGame}
          onClose={onCloseGame}
          shellStyle={gameShellStyle}
          themeMode={gameShellTheme}
          playMode={playMode}
          playerCount={playerCount}
        />
      </Suspense>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto p-4 sm:p-6">
      <header className="mx-auto w-full max-w-4xl border-b border-border pb-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-raised text-primary"><Icon className="h-5 w-5" /></div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">ConvoCade</p>
              <h1 className="mt-0.5 text-2xl font-black tracking-tight text-foreground">{game.title}</h1>
              <p className="mt-1 text-sm text-muted">{game.description}</p>
            </div>
          </div>
          <span className="rounded-full border border-border bg-raised px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">{game.category}</span>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-4xl flex-1 content-center gap-4 py-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Ready?</p>
          <h2 className="mt-2 text-xl font-black text-foreground">Start a clean round.</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted">Choose how you want to play. The game opens in a focused full-screen workspace with only the controls you need.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {modes.map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => onPlayModeChange(mode.id)}
                className={cn(
                  "rounded-xl border px-3 py-2 text-xs font-bold transition-[transform,opacity]",
                  playMode === mode.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-raised text-muted hover:text-foreground"
                )}
              >
                {mode.label}
              </button>
            ))}
          </div>
          {game.id === "ludo" ? (
            <div className="mt-5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Players</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {[2, 3, 4].map((count) => (
                  <button
                    key={count}
                    type="button"
                    aria-pressed={playerCount === count}
                    onClick={() => setPlayerCount(count)}
                    className={cn(
                      "min-h-11 rounded-xl border text-sm font-bold transition-[transform,opacity]",
                      playerCount === count
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-raised text-muted hover:text-foreground"
                    )}
                  >
                    {count} players
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => {
              if (playMode === "online" && lobby) onOpenLobby(lobby.id, game.id, title || "Game lobby", game.title);
              else onStartGame();
            }}
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-[transform,opacity] hover:opacity-92"
          >
            {playMode === "online" ? (lobby ? "Open online lobby" : "No lobby yet") : "Start game"}
          </button>
        </section>

        <aside className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Rules</h2>
          <div className="mt-4 space-y-3">
            {game.rules.map((rule, index) => (
              <div key={rule} className="flex gap-2.5 text-sm leading-5 text-foreground">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary text-[10px] font-black text-primary-foreground">{index + 1}</span>
                <span>{rule}</span>
              </div>
            ))}
          </div>
        </aside>
      </main>
    </div>
  );
}
