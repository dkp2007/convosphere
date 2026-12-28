import { formatDistanceToNowStrict } from "date-fns";
import { Camera, Clock3, Image as ImageIcon, Plus, Sparkles } from "lucide-react";
import Avatar from "../../components/Avatar";
import StoryViewerOverlay from "../../components/StoryViewerOverlay";
import type { StoryRecord, UserProfile } from "../../lib/appTypes";
import { cn } from "../../utils/cn";
import { SoundManager } from "../../utils/sounds";
import { getDisplayName } from "../../utils/users";

type StoriesTabProps = {
  statusStories: StoryRecord[];
  selectedStory: StoryRecord | null;
  user: UserProfile;
  onOpenStoryStudio: () => void;
  onSelectStory: (storyId: string) => void;
  onCloseStory: () => void;
  onReactToStory: (emoji: string) => void;
  onRemoveStory: (storyId: string) => void;
};

export default function StoriesTab({
  statusStories,
  selectedStory,
  user,
  onOpenStoryStudio,
  onSelectStory,
  onCloseStory,
  onReactToStory,
  onRemoveStory,
}: StoriesTabProps) {
  const getAudienceLabel = (story: StoryRecord) =>
    story.audienceMode === "selected"
      ? `Only ${story.audienceCount}`
      : story.audienceMode === "excluded"
        ? `Except ${story.audienceCount}`
        : "Contacts";

  return (
    <section className="convo-stories-view flex h-full flex-col overflow-hidden border border-app bg-app xl:grid xl:grid-cols-[minmax(320px,0.95fr)_minmax(0,1.35fr)]">
      <aside
        className={cn(
          "flex shrink-0 flex-col border-b border-app bg-panel-strong xl:min-h-0 xl:border-b-0 xl:border-r xl:border-app",
          selectedStory ? "hidden xl:flex" : "flex flex-1"
        )}
      >
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-app px-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-app">Moments</h2>
            <p className="text-xs text-app-muted">{statusStories.length} live</p>
          </div>
          <button
            type="button"
            onClick={() => {
              SoundManager.playModalOpen();
              onOpenStoryStudio();
            }}
            className="inline-flex h-9 items-center gap-2 rounded-full bg-[var(--app-cyan)] px-3 text-xs font-semibold text-primary-foreground transition hover:brightness-110"
          >
            <Plus className="h-4 w-4" />
            New
          </button>
        </header>

        <div className="no-scrollbar flex-1 overflow-y-auto p-4 pb-24">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                SoundManager.playModalOpen();
                onOpenStoryStudio();
              }}
              className="group min-h-[132px] border border-dashed border-app bg-panel-soft p-3 text-left transition hover:bg-[var(--app-panel)]"
            >
              <div className="flex h-full flex-col justify-between">
                <div className="flex items-center justify-between">
                  <Avatar user={user} fallback={getDisplayName(user)} size="sm" />
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--app-cyan)] text-primary-foreground">
                    <Camera className="h-4 w-4" />
                  </span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-app">New moment</p>
                  <p className="mt-0.5 text-xs text-app-muted">Photo or video</p>
                </div>
              </div>
            </button>

            {statusStories.map((story, index) => (
              <button
                key={story.id}
                type="button"
                onClick={() => onSelectStory(story.id)}
                className={cn(
                  "group relative min-h-[132px] overflow-hidden border bg-panel-soft text-left transition hover:border-[var(--app-cyan)]/50",
                  index % 5 === 0 && "col-span-2 min-h-[168px]",
                  selectedStory?.id === story.id ? "border-[var(--app-cyan)]" : "border-app",
                  story.hasViewed ? "opacity-80" : ""
                )}
              >
                {story.mediaType === "image" ? (
                  <img src={story.mediaUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                ) : (
                  <video src={story.mediaUrl} preload="metadata" muted playsInline className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/78 via-black/18 to-black/20" />
                <div className="relative z-10 flex h-full flex-col justify-between p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 border border-border bg-background/85 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground">
                      {story.mediaType === "video" ? "Clip" : "Frame"}
                    </span>
                    {story.author?.id === user.id ? (
                      <span className="border border-border bg-background/85 px-2 py-1 text-[10px] text-foreground">
                        {getAudienceLabel(story)}
                      </span>
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Avatar user={story.author || undefined} fallback={getDisplayName(story.author, "S")} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{getDisplayName(story.author)}</p>
                        <p className="flex items-center gap-1 text-[11px] text-foreground">
                          <Clock3 className="h-3 w-3" />
                          {formatDistanceToNowStrict(story.createdAt, { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {statusStories.length === 0 ? (
            <div className="mt-3 border border-dashed border-app bg-panel-soft px-3 py-2 text-xs text-app-muted">
              No moments yet.
            </div>
          ) : null}
        </div>
      </aside>

      <main
        className={cn(
          "relative flex min-h-0 flex-1 flex-col items-center justify-center bg-app",
          selectedStory ? "flex" : "hidden xl:flex"
        )}
      >
        {selectedStory ? (
          <StoryViewerOverlay
            story={selectedStory}
            currentUser={user}
            onClose={onCloseStory}
            onReact={(emoji) => onReactToStory(emoji)}
            onRemove={selectedStory.author?.id === user.id ? () => onRemoveStory(selectedStory.id) : undefined}
          />
        ) : (
          <div className="flex items-center gap-3 text-sm text-app-muted">
            <span className="inline-flex h-9 w-9 items-center justify-center border border-app bg-panel-soft text-[var(--app-cyan)]">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>Select a moment</span>
            <ImageIcon className="h-4 w-4" />
          </div>
        )}
      </main>
    </section>
  );
}
