import type { TabType } from "../../lib/appTypes";
import { cn } from "../../utils/cn";
import { SoundManager } from "../../utils/sounds";
import { mobileTabs } from "./chatConfig";

type MobileTabBarProps = {
  activeTab: TabType;
  hidden: boolean;
  missedCallCount: number;
  onTabChange: (tab: TabType) => void;
};

export default function MobileTabBar({
  activeTab,
  hidden,
  missedCallCount,
  onTabChange,
}: MobileTabBarProps) {
  return (
    <nav
      className={cn(
        "convo-mobile-dock fixed bottom-0 left-0 right-0 z-20 border-t border-border bg-surface px-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden",
        hidden ? "hidden" : ""
      )}
    >
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${mobileTabs.length}, minmax(0, 1fr))` }}>
        {mobileTabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-label={id === "stories" ? "Status" : label}
            aria-current={activeTab === id ? "page" : undefined}
            onClick={() => {
              onTabChange(id);
              SoundManager.playUIClick();
            }}
            className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-lg border border-transparent px-0.5 py-2 text-[9px] tracking-normal transition-[background-color,color,transform] sm:text-[10px] sm:tracking-[0.04em]",
              activeTab === id
                ? "bg-primary/12 text-primary font-semibold"
                : "bg-transparent text-muted hover:bg-raised hover:text-foreground"
            )}
          >
            <span className="relative inline-flex">
              <Icon aria-hidden="true" className="h-4 w-4" />
              {id === "calls" && missedCallCount > 0 ? (
                <span className="absolute -right-3 -top-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-danger-foreground">
                  {missedCallCount > 9 ? "9+" : missedCallCount}
                </span>
              ) : null}
            </span>
            <span
              className={cn(
                "min-h-[2.2em] max-w-full text-center leading-[1.05]",
                id === "features" ? "whitespace-normal" : "whitespace-normal break-words"
              )}
            >
              {id === "features" ? (
                <>
                  <span className="block">Convo</span>
                  <span className="block">Cade</span>
                </>
              ) : (
                label
              )}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}
