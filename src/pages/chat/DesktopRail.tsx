import { Monitor, Moon, Settings2, SunMedium } from "lucide-react";
import Avatar from "../../components/Avatar";
import BrandMark from "../../components/BrandMark";
import { gameLibrary } from "../../components/convocade/data";
import { useThemeContext } from "../../contexts/ThemeContext";
import type { AppTheme, TabType, ThemePreference, UserProfile } from "../../lib/appTypes";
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

const THEME_CYCLE: ThemePreference[] = ["light", "dark", "system"];

export default function DesktopRail({
  activeTab,
  missedCallCount,
  user,
  minimizedGameIds,
  onTabChange,
  onRestoreMinimizedGame,
  onProfileOpen,
}: DesktopRailProps) {
  const { themePreference, setThemePreference } = useThemeContext();
  const minimizedGames = gameLibrary.filter((game) => minimizedGameIds.includes(game.id));

  const nextPreference = THEME_CYCLE[(THEME_CYCLE.indexOf(themePreference) + 1) % THEME_CYCLE.length];
  const themeLabel =
    themePreference === "light"
      ? "Theme: Light (click for Dark)"
      : themePreference === "dark"
        ? "Theme: Dark (click for System)"
        : "Theme: System (click for Light)";

  return (
    <aside className="convo-desktop-rail relative z-30 hidden w-[80px] shrink-0 flex-col items-center justify-between border-r border-border bg-surface px-2 py-4 lg:flex">
      <div className="flex min-h-0 w-full flex-col items-center gap-5">
        <div className="mb-1 flex flex-col items-center gap-1" title="ConvoSphere">
          <BrandMark size="sm" className="h-10 w-10 rounded-xl border-0 bg-transparent p-0 transition-transform hover:scale-105" imageClassName="h-full w-full object-contain" />
          <span className="font-display text-[9px] font-semibold tracking-[-0.03em] text-foreground">ConvoSphere</span>
        </div>
        <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-1.5">
          {desktopRailTabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              title={id === "stories" ? "Status" : label}
              aria-label={id === "stories" ? "Status" : label}
              aria-current={activeTab === id ? "page" : undefined}
              onClick={() => onTabChange(id)}
              className={cn(
                "group relative inline-flex min-h-[54px] w-full flex-col items-center justify-center gap-1 rounded-lg border border-transparent px-1 text-[10px] font-semibold transition-[background-color,color,transform] duration-150",
                activeTab === id
                  ? "bg-primary/12 text-primary"
                  : "text-muted hover:bg-raised hover:text-foreground"
              )}
            >
              {activeTab === id ? <span className="absolute left-0 h-7 w-0.5 rounded-r-full bg-primary" /> : null}
              <Icon aria-hidden="true" className="h-[18px] w-[18px] transition-transform duration-150 group-hover:scale-105" />
              <span className="truncate">{id === "stories" ? "Moments" : id === "features" ? "Games" : label}</span>
              {id === "calls" && missedCallCount > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-danger-foreground">
                  {missedCallCount > 9 ? "9+" : missedCallCount}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        {minimizedGames.length ? (
          <div className="flex w-full flex-col items-center gap-2 border-t border-border pt-3">
            {minimizedGames.map((game) => {
              const Icon = game.icon;
              return (
                <button
                  key={game.id}
                  type="button"
                  title={`Open ${game.title}`}
                  aria-label={`Open minimized ${game.title}`}
                  onClick={() => onRestoreMinimizedGame(game.id)}
                  className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-primary transition-[transform,opacity] hover:scale-105 hover:text-foreground"
                >
                  <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
                  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-raised" />
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      <div className="flex w-full flex-col items-center gap-2.5 border-t border-border pt-4">
        <button
          type="button"
          title="Settings"
          aria-label="Settings"
          aria-current={activeTab === "settings" ? "page" : undefined}
          onClick={() => onTabChange("settings")}
            className={cn(
              "group relative inline-flex min-h-[54px] w-full flex-col items-center justify-center gap-1 rounded-lg border border-transparent px-1 text-[10px] font-semibold transition-[background-color,color,transform] duration-150",
            activeTab === "settings"
                ? "bg-primary/12 text-primary"
                : "text-muted hover:bg-raised hover:text-foreground"
          )}
        >
          {activeTab === "settings" ? <span className="absolute left-0 h-7 w-0.5 rounded-r-full bg-primary" /> : null}
          <Settings2 aria-hidden="true" className="h-[18px] w-[18px] transition-transform duration-150 group-hover:rotate-12" />
          <span>Settings</span>
        </button>
        <button
          type="button"
          title={themeLabel}
          aria-label={themeLabel}
          onClick={() => {
            setThemePreference(nextPreference);
            SoundManager.playUIClick();
          }}
          className="group relative inline-flex h-12 w-12 items-center justify-center rounded-xl border border-transparent text-muted transition-[transform,opacity] duration-150 hover:border-border hover:bg-surface hover:text-foreground active:scale-95"
        >
          {themePreference === "dark" ? (
            <Moon aria-hidden="true" className="h-[19px] w-[19px] text-primary transition-transform duration-150 group-hover:scale-110" />
          ) : themePreference === "light" ? (
            <SunMedium aria-hidden="true" className="h-[19px] w-[19px] text-accent transition-transform duration-150 group-hover:scale-110" />
          ) : (
            <Monitor aria-hidden="true" className="h-[19px] w-[19px] text-primary transition-transform duration-150 group-hover:scale-110" />
          )}
        </button>
        <button
          type="button"
          title="Profile"
          aria-label="Profile"
          onClick={onProfileOpen}
          className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-transparent transition-[transform,opacity] hover:border-border hover:bg-surface hover:scale-105"
        >
          <Avatar user={user} fallback={getDisplayName(user)} size="sm" />
        </button>
      </div>
    </aside>
  );
}
