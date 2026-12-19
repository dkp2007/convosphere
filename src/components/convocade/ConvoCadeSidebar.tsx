import { Gamepad2, Minimize2 } from "lucide-react";
import type { CSSProperties } from "react";
import { cn } from "../../utils/cn";
import type { ConvoCadeGame } from "./data";

type ConvoCadeSidebarProps = {
  games: readonly ConvoCadeGame[];
  selectedGameId: string | null;
  minimizedGameIds: readonly string[];
  themeMode: "light" | "dark";
  onSelectGame: (gameId: string) => void;
};

export default function ConvoCadeSidebar({
  games,
  selectedGameId,
  minimizedGameIds,
  themeMode,
  onSelectGame,
}: ConvoCadeSidebarProps) {
  const isLightTheme = themeMode === "light";
  const minimizedGames = games.filter((game) => minimizedGameIds.includes(game.id));

  return (
    <aside className="flex shrink-0 flex-col border-r border-app bg-panel-strong shadow-[18px_0_60px_rgba(2,6,23,0.11)] backdrop-blur-2xl xl:h-full">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-app px-4 xl:h-[66px]">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[rgb(var(--convocade-accent-rgb)/0.10)] text-[var(--app-accent)] shadow-[0_12px_28px_rgb(var(--convocade-accent-rgb)/0.16)]">
            <Gamepad2 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-semibold text-app">ConvoCade</h1>
            <p className="text-xs font-medium text-app-muted">{games.length} games</p>
          </div>
        </div>
      </header>

      <div className="no-scrollbar overflow-x-auto px-3 py-2 xl:flex-1 xl:overflow-y-auto xl:py-3">
        <div className="flex gap-2 xl:grid xl:gap-2.5">
          {games.map((game) => {
            const Icon = game.icon;
            const isActive = selectedGameId === game.id;
            const style = {
              "--game-accent": game.accent,
              "--game-accent-rgb": game.accentRgb,
              borderColor: isActive ? game.accent : isLightTheme ? "rgba(226,232,240,0.9)" : "rgba(148,163,184,0.18)",
              background: isActive
                ? isLightTheme
                  ? `linear-gradient(135deg, rgb(${game.accentRgb} / 0.11), rgba(255,255,255,0.94))`
                  : `linear-gradient(135deg, rgb(${game.accentRgb} / 0.20), rgba(15,23,42,0.92))`
                : isLightTheme
                  ? "rgba(255,255,255,0.78)"
                  : "rgba(15,23,42,0.66)",
              boxShadow: isActive
                ? `0 20px 46px rgb(${game.accentRgb} / 0.18)`
                : isLightTheme
                  ? "0 14px 30px rgba(148,163,184,0.10)"
                  : "0 14px 30px rgba(2,6,23,0.18)",
            } as CSSProperties;

            return (
              <button
                key={game.id}
                type="button"
                onClick={() => onSelectGame(game.id)}
                className={cn(
                  "group relative flex min-w-[166px] items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition duration-200 xl:w-full xl:min-w-0",
                  isLightTheme ? "hover:-translate-y-0.5 hover:border-[var(--game-accent)] hover:bg-white" : "hover:-translate-y-0.5 hover:border-[var(--game-accent)] hover:bg-slate-900"
                )}
                style={style}
              >
                <span
                  className={cn(
                    "absolute left-0 top-1/2 h-8 w-1 -translate-y-1/2 rounded-r-full bg-[var(--game-accent)] transition",
                    isActive ? "opacity-100" : "opacity-0"
                  )}
                />
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-app bg-panel-soft text-[var(--game-accent)] shadow-sm transition group-hover:scale-105">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-app">{game.title}</span>
                  <span className="block truncate text-xs font-medium text-app-muted">
                    {game.players} / {game.category}
                  </span>
                </span>
                <span className="hidden rounded-full border border-app bg-panel-soft px-2 py-1 text-[10px] font-bold text-app-muted sm:inline-flex">
                  {game.status}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {minimizedGames.length ? (
        <section className="border-t border-app px-3 py-3">
          <div className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-black uppercase tracking-[0.16em] text-app-muted">
            <Minimize2 className="h-3.5 w-3.5" />
            Minimized
          </div>
          <div className="grid gap-2">
            {minimizedGames.map((game) => {
              const Icon = game.icon;
              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => onSelectGame(game.id)}
                  className="flex items-center gap-2 rounded-2xl border border-app bg-panel-soft px-2.5 py-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--app-accent)] hover:bg-[var(--app-panel)]"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[rgb(var(--convocade-accent-rgb)/0.10)] text-[var(--app-accent)]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-app">{game.title}</span>
                    <span className="block text-[11px] font-bold text-[var(--app-accent)]">Resume</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}
    </aside>
  );
}
