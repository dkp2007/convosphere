import React from "react";
import { Bell, ImagePlus, Lock, PhoneCall, Pin, Settings2, X } from "lucide-react";
import type { BuiltInNotificationToneId, BuiltInRingtoneId } from "../../utils/soundPreferences";
import {
  NOTIFICATION_TONE_OPTIONS,
  RINGTONE_OPTIONS,
} from "../../utils/soundPreferences";
import type { ChatPreferences, ChatSummary } from "../../lib/appTypes";
import { CHAT_THEME_OPTIONS, getChatTheme, type ChatThemeId } from "../../lib/chatThemes";
import { useThemeContext } from "../../contexts/ThemeContext";
import { cn } from "../../utils/cn";

type ChatSettingsSheetProps = {
  chat: ChatSummary;
  title: string;
  preferences: ChatPreferences;
  isOpen: boolean;
  onClose: () => void;
  onThemeChange: (themeId: ChatThemeId) => void;
  onBackgroundUpload: (file: File) => Promise<void>;
  onClearBackground: () => void;
  onNotificationToneChange: (tone: BuiltInNotificationToneId | null) => void;
  onRingtoneChange: (tone: BuiltInRingtoneId | null) => void;
  onPreviewNotificationTone: (tone: BuiltInNotificationToneId) => void;
  onPreviewRingtoneTone: (tone: BuiltInRingtoneId) => void;
  onArchiveToggle: (nextValue: boolean) => void;
  onLockToggle: (nextValue: boolean) => void;
  onPinToggle: (nextValue: boolean) => void;
  backgroundInputRef: React.RefObject<HTMLInputElement | null>;
};

export default function ChatSettingsSheet({
  chat,
  title,
  preferences,
  isOpen,
  onClose,
  onThemeChange,
  onBackgroundUpload,
  onClearBackground,
  onNotificationToneChange,
  onRingtoneChange,
  onPreviewNotificationTone,
  onPreviewRingtoneTone,
  onArchiveToggle,
  onLockToggle,
  onPinToggle,
  backgroundInputRef,
}: ChatSettingsSheetProps) {
  const { theme } = useThemeContext();
  const isLightTheme = theme === "light";

  if (!isOpen) {
    return null;
  }

  const activeTheme = getChatTheme(preferences.themeId);

  return (
    <div className="convo-chat-settings-sheet fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 backdrop-blur-md md:items-center md:p-6">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[1.6rem] border border-app bg-panel-strong text-app shadow-[var(--app-shadow)]">
        <div className="flex items-center justify-between gap-4 border-b border-app px-5 py-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--app-cyan)]">Specific Chat Settings</p>
            <h3 className="mt-1 text-xl font-semibold text-app">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-app bg-panel-soft p-2 text-app-muted transition hover:bg-panel-strong hover:text-app"
            aria-label="Close chat settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 scrollbar-thin">
          <div
            className="rounded-[1.4rem] border border-app p-4"
            style={{
              backgroundColor: isLightTheme ? "#ffffff" : activeTheme.backgroundColor,
              backgroundImage: preferences.backgroundImageUrl
                ? isLightTheme
                  ? `linear-gradient(rgba(255,255,255,0.82), rgba(245,245,245,0.9)), url(${preferences.backgroundImageUrl})`
                  : `linear-gradient(rgba(17,24,39,0.18), rgba(17,24,39,0.4)), url(${preferences.backgroundImageUrl})`
                : isLightTheme
                  ? "radial-gradient(circle at top left, rgba(6,182,212,0.08), transparent 24%), radial-gradient(circle at bottom right, rgba(225,29,72,0.08), transparent 28%), linear-gradient(180deg, #ffffff, #f5f5f5)"
                  : activeTheme.backgroundImage,
              backgroundSize: preferences.backgroundImageUrl ? "cover" : "auto",
              backgroundPosition: "center",
            }}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-app-muted">Preview</p>
                <p className="mt-1 text-lg font-semibold text-app">{chat.isGroup ? "Group chat" : "Direct chat"}</p>
                <p className="mt-1 text-sm text-app-muted">
                  {preferences.backgroundImageUrl ? "Custom photo active." : activeTheme.description}
                </p>
              </div>
              <Settings2 className="h-8 w-8 text-[var(--app-cyan)]" />
            </div>
          </div>

          <section className="mt-5">
            <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">Themes</p>
            <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {CHAT_THEME_OPTIONS.map((themeOption) => (
                <button
                  key={themeOption.id}
                  type="button"
                  onClick={() => onThemeChange(themeOption.id)}
                  className={cn(
                    "rounded-[1.2rem] border p-3 text-left transition",
                    preferences.themeId === themeOption.id
                      ? "border-[color:var(--app-cyan)] bg-[color:var(--app-cyan)]/15 shadow-sm"
                      : "border-app bg-panel-soft hover:bg-panel-strong"
                  )}
                >
                  <div
                    className="h-24 rounded-[1rem] border border-app/40"
                    style={{
                      backgroundColor: themeOption.backgroundColor,
                      backgroundImage: themeOption.backgroundImage,
                    }}
                  />
                  <p className="mt-3 text-sm font-semibold text-app">{themeOption.label}</p>
                  <p className="mt-1 text-xs leading-5 text-app-muted">{themeOption.description}</p>
                </button>
              ))}
            </div>
          </section>

          <section className="mt-6 rounded-[1.25rem] border border-app bg-panel-soft p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <ImagePlus className="mt-0.5 h-5 w-5 text-[var(--app-cyan)]" />
                <div>
                  <p className="text-sm font-medium text-app">Custom Background Photo</p>
                  <p className="mt-1 text-xs leading-5 text-app-muted">
                    Pick a photo for this chat only. It layers over the active theme.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => backgroundInputRef.current?.click()}
                  className="rounded-full bg-[var(--app-cyan)] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:opacity-90"
                >
                  Choose Photo
                </button>
                {preferences.backgroundImageUrl ? (
                  <button
                    type="button"
                    onClick={onClearBackground}
                    className="rounded-full border border-app bg-panel-strong px-4 py-2 text-sm text-app-muted transition hover:text-app"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </div>
            <input
              ref={backgroundInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                void onBackgroundUpload(file);
                event.target.value = "";
              }}
            />
          </section>

          <div className="mt-6 grid gap-4 xl:grid-cols-2">
            <section className="rounded-[1.25rem] border border-app bg-panel-soft p-4">
              <div className="flex items-start gap-3">
                <Bell className="mt-0.5 h-5 w-5 text-[var(--app-cyan)]" />
                <div>
                  <p className="text-sm font-medium text-app">Notification Tone</p>
                  <p className="mt-1 text-xs leading-5 text-app-muted">
                    Override the default alert just for {title}.
                  </p>
                </div>
              </div>
              <div className="mt-4 grid gap-2">
                <button
                  type="button"
                  onClick={() => onNotificationToneChange(null)}
                  className={cn(
                    "rounded-[1rem] border px-3 py-3 text-left transition",
                    preferences.notificationTone === null
                      ? "border-[color:var(--app-cyan)] bg-[color:var(--app-cyan)]/15 shadow-sm"
                      : "border-app bg-panel-strong hover:bg-panel-soft"
                  )}
                >
                  <p className="text-sm font-medium text-app">Use global default</p>
                </button>
                {NOTIFICATION_TONE_OPTIONS.filter((tone) => tone.id !== "custom").map((tone) => (
                  <div
                    key={tone.id}
                    className={cn(
                      "flex items-center gap-3 rounded-[1rem] border px-3 py-3",
                      preferences.notificationTone === tone.id
                        ? "border-[color:var(--app-cyan)] bg-[color:var(--app-cyan)]/15 shadow-sm"
                        : "border-app bg-panel-strong"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => onNotificationToneChange(tone.id)}
                      className="flex-1 text-left"
                    >
                      <p className="text-sm font-medium text-app">{tone.label}</p>
                      <p className="mt-1 text-xs text-app-muted">{tone.description}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewNotificationTone(tone.id)}
                      className="rounded-full border border-app bg-panel-soft px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-app transition hover:bg-panel-strong"
                    >
                      Preview
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-[1.25rem] border border-app bg-panel-soft p-4">
              <div className="flex items-start gap-3">
                <PhoneCall className="mt-0.5 h-5 w-5 text-[var(--app-cyan)]" />
                <div>
                  <p className="text-sm font-medium text-app">Ringtone</p>
                  <p className="mt-1 text-xs leading-5 text-app-muted">
                    Set a custom call ring just for this conversation.
                  </p>
                </div>
              </div>
              <div className="mt-4 grid gap-2">
                <button
                  type="button"
                  onClick={() => onRingtoneChange(null)}
                  className={cn(
                    "rounded-[1rem] border px-3 py-3 text-left transition",
                    preferences.ringtoneTone === null
                      ? "border-[color:var(--app-cyan)] bg-[color:var(--app-cyan)]/15 shadow-sm"
                      : "border-app bg-panel-strong hover:bg-panel-soft"
                  )}
                >
                  <p className="text-sm font-medium text-app">Use global default</p>
                </button>
                {RINGTONE_OPTIONS.filter((tone) => tone.id !== "custom").map((tone) => (
                  <div
                    key={tone.id}
                    className={cn(
                      "flex items-center gap-3 rounded-[1rem] border px-3 py-3",
                      preferences.ringtoneTone === tone.id
                        ? "border-[color:var(--app-cyan)] bg-[color:var(--app-cyan)]/15 shadow-sm"
                        : "border-app bg-panel-strong"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => onRingtoneChange(tone.id)}
                      className="flex-1 text-left"
                    >
                      <p className="text-sm font-medium text-app">{tone.label}</p>
                      <p className="mt-1 text-xs text-app-muted">{tone.description}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewRingtoneTone(tone.id)}
                      className="rounded-full border border-app bg-panel-soft px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-app transition hover:bg-panel-strong"
                    >
                      Preview
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="mt-6 grid gap-4 xl:grid-cols-2">
            <button
              type="button"
              onClick={() => onPinToggle(!preferences.isPinned)}
              className="rounded-[1.25rem] border border-app bg-panel-soft p-4 text-left transition hover:bg-panel-strong"
            >
              <div className="flex items-start gap-3">
                <Pin className="mt-0.5 h-5 w-5 text-[var(--app-cyan)]" />
                <div>
                  <p className="text-sm font-medium text-app">{preferences.isPinned ? "Unpin chat" : "Pin chat"}</p>
                  <p className="mt-1 text-xs leading-5 text-app-muted">
                    {preferences.isPinned
                      ? "Let this chat return to normal sorting."
                      : "Keep this conversation at the top of your chat list."}
                  </p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onArchiveToggle(!preferences.isArchived)}
              className="rounded-[1.25rem] border border-app bg-panel-soft p-4 text-left transition hover:bg-panel-strong"
            >
              <p className="text-sm font-medium text-app">{preferences.isArchived ? "Unarchive chat" : "Archive chat"}</p>
              <p className="mt-1 text-xs leading-5 text-app-muted">
                {preferences.isArchived
                  ? "Bring this conversation back into the main chat list."
                  : "Move this conversation out of the main chat list without deleting anything."}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onLockToggle(!preferences.isLocked)}
              className="rounded-[1.25rem] border border-app bg-panel-soft p-4 text-left transition hover:bg-panel-strong"
            >
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 text-[var(--app-cyan)]" />
                <div>
                  <p className="text-sm font-medium text-app">{preferences.isLocked ? "Unlock protection" : "Lock chat"}</p>
                  <p className="mt-1 text-xs leading-5 text-app-muted">
                    {preferences.isLocked
                      ? "This thread will open normally again."
                      : "Hide the conversation behind an extra in-app unlock step on this device session."}
                  </p>
                </div>
              </div>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
