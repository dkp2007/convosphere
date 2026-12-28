import { Gamepad2, Minimize2 } from "lucide-react";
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
  onSelectGame,
}: ConvoCadeSidebarProps) {
  const minimizedGames = games.filter((game) => minimizedGameIds.includes(game.id));

  return (
    <aside className="flex shrink-0 flex-col border-r border-border bg-surface xl:h-full">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-4 xl:h-[66px]">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-raised text-primary">
            <Gamepad2 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-semibold text-foreground">ConvoCade</h1>
            <p className="text-xs font-medium text-muted">{games.length} games</p>
          </div>
        </div>
      </header>

      <div className="no-scrollbar overflow-x-auto px-3 py-2 xl:flex-1 xl:overflow-y-auto xl:py-3">
        <div className="flex gap-2 xl:grid xl:gap-2.5">
          {games.map((game) => {
            const Icon = game.icon;
            const isActive = selectedGameId === game.id;

            return (
              <button
                key={game.id}
                type="button"
                onClick={() => onSelectGame(game.id)}
                className={cn(
                  "group relative flex min-w-[166px] items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-[transform,opacity] duration-150 hover:-translate-y-0.5 xl:w-full xl:min-w-0",
                  isActive
                    ? "border-primary bg-raised"
                    : "border-border bg-surface hover:bg-raised"
                )}
              >
                <span
                  className={cn(
                    "absolute left-0 top-1/2 h-8 w-1 -translate-y-1/2 rounded-r-full bg-primary transition-opacity",
                    isActive ? "opacity-100" : "opacity-0"
                  )}
                />
                <span
                  className={cn(
                    "grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border transition-transform group-hover:scale-105",
                    isActive ? "bg-primary text-primary-foreground" : "bg-raised text-primary"
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-foreground">{game.title}</span>
                  <span className="block truncate text-xs font-medium text-muted">
                    {game.players} / {game.category}
                  </span>
                </span>
                <span className="hidden rounded-full border border-border bg-surface px-2 py-1 text-[10px] font-bold text-muted sm:inline-flex">
                  {game.status}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {minimizedGames.length ? (
        <section className="border-t border-border px-3 py-3">
          <div className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-black uppercase tracking-[0.16em] text-muted">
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
                  className="flex items-center gap-2 rounded-2xl border border-border bg-raised px-2.5 py-2 text-left transition-[transform,opacity] hover:-translate-y-0.5 hover:opacity-90"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{game.title}</span>
                    <span className="block text-[11px] font-bold text-primary">Resume</span>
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
