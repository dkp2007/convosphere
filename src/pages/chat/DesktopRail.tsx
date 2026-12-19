import { Moon, Settings2, SunMedium } from "lucide-react";
import Avatar from "../../components/Avatar";
import BrandMark from "../../components/BrandMark";
import { gameLibrary } from "../../components/convocade/data";
import type { AppTheme, TabType, UserProfile } from "../../lib/appTypes";
import { cn } from "../../utils/cn";
import { SoundManager } from "../../utils/sounds";
import { getDisplayName } from "../../utils/users";
import { desktopRailTabs } from "./chatConfig";

type DesktopRailProps = {
  activeTab: TabType;
  missedCallCount: number;
  theme: AppTheme;
  user: UserProfile;
  minimizedGameIds: string[];
  onTabChange: (tab: TabType) => void;
  onRestoreMinimizedGame: (gameId: string) => void;
  onProfileOpen: () => void;
  onToggleTheme: () => void;
};

export default function DesktopRail({
  activeTab,
  missedCallCount,
  theme,
  user,
  minimizedGameIds,
  onTabChange,
  onRestoreMinimizedGame,
  onProfileOpen,
  onToggleTheme,
}: DesktopRailProps) {
  const minimizedGames = gameLibrary.filter((game) => minimizedGameIds.includes(game.id));

  return (
    <aside className="convo-desktop-rail relative z-30 hidden w-[88px] shrink-0 flex-col items-center justify-between border-r border-app bg-[var(--app-panel-strong)] px-3 py-4 lg:flex">
      <div className="flex min-h-0 w-full flex-col items-center gap-5">
        <BrandMark size="sm" className="mb-1 h-11 w-11 rounded-xl bg-panel-soft p-1 shadow-none transition-transform hover:scale-105" imageClassName="h-full w-full object-contain" />
        <div className="flex min-h-0 flex-1 flex-col items-center gap-2">
          {desktopRailTabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              title={id === "stories" ? "Status" : label}
              aria-label={id === "stories" ? "Status" : label}
              aria-current={activeTab === id ? "page" : undefined}
              onClick={() => onTabChange(id)}
              className={cn(
                "group relative inline-flex h-12 w-12 items-center justify-center rounded-xl border transition-all duration-200",
                activeTab === id
                  ? "border-transparent bg-[var(--app-accent)] text-white shadow-md shadow-[var(--app-accent)]/25 dark:shadow-[0_0_18px_rgba(255,92,119,0.45)]"
                  : "border-transparent text-app-muted hover:border-app hover:bg-panel-soft hover:text-app"
              )}
            >
              <Icon aria-hidden="true" className="h-[19px] w-[19px] transition-transform duration-150 group-hover:scale-110" />
              {id === "calls" && missedCallCount > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#f15c6d] px-1 text-[10px] font-bold text-white shadow-sm">
                  {missedCallCount > 9 ? "9+" : missedCallCount}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        {minimizedGames.length ? (
          <div className="flex w-full flex-col items-center gap-2 border-t border-app pt-3">
            {minimizedGames.map((game) => {
              const Icon = game.icon;
              return (
                <button
                  key={game.id}
                  type="button"
                  title={`Open ${game.title}`}
                  aria-label={`Open minimized ${game.title}`}
                  onClick={() => onRestoreMinimizedGame(game.id)}
                  className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl border border-app bg-panel-soft text-[var(--app-accent)] transition-all hover:scale-105 hover:bg-[var(--app-panel)] hover:text-app"
                >
                  <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
                  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[var(--app-accent)] ring-2 ring-[var(--app-panel-strong)]" />
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      <div className="flex w-full flex-col items-center gap-2.5 border-t border-app pt-4">
        <button
          type="button"
          title="Settings"
          aria-label="Settings"
          aria-current={activeTab === "settings" ? "page" : undefined}
          onClick={() => onTabChange("settings")}
          className={cn(
            "group relative inline-flex h-12 w-12 items-center justify-center rounded-xl border transition-all duration-200",
            activeTab === "settings"
              ? "border-transparent bg-[var(--app-accent)] text-white shadow-md shadow-[var(--app-accent)]/25 dark:shadow-[0_0_18px_rgba(255,92,119,0.45)]"
              : "border-transparent text-app-muted hover:border-app hover:bg-panel-soft hover:text-app"
          )}
        >
          <Settings2 aria-hidden="true" className="h-[19px] w-[19px] transition-transform duration-150 group-hover:rotate-45" />
        </button>
        <button
          type="button"
          title={theme === "dark" ? "Switch to light mode (warm editorial)" : "Switch to dark mode (midnight sapphire)"}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          onClick={() => {
            onToggleTheme();
            SoundManager.playUIClick();
          }}
          className="group relative inline-flex h-12 w-12 items-center justify-center rounded-xl border border-transparent text-app-muted transition-all duration-200 hover:border-app hover:bg-panel-soft hover:text-app active:scale-95"
        >
          {theme === "dark" ? (
            <SunMedium aria-hidden="true" className="h-[19px] w-[19px] text-amber-400 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
          ) : (
            <Moon aria-hidden="true" className="h-[19px] w-[19px] text-[var(--app-cyan)] transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />
          )}
        </button>
        <button
          type="button"
          title="Profile"
          aria-label="Profile"
          onClick={onProfileOpen}
          className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-transparent transition hover:border-app hover:bg-panel-soft hover:scale-105"
        >
          <Avatar user={user} fallback={getDisplayName(user)} size="sm" />
        </button>
      </div>
    </aside>
  );
}
