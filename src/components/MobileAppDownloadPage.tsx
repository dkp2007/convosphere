import { Monitor, Moon, SunMedium } from "lucide-react";
import BrandMark from "./BrandMark";
import { useThemeContext } from "../contexts/ThemeContext";
import { APP_MOTTO, APP_NAME } from "../lib/brand";
import type { ThemePreference } from "../lib/appTypes";
import { SoundManager } from "../utils/sounds";

const THEME_CYCLE: ThemePreference[] = ["light", "dark", "system"];

export default function MobileAppDownloadPage() {
  const { themePreference, setThemePreference } = useThemeContext();
  const androidUrl = import.meta.env.VITE_ANDROID_APP_URL;
  const iosUrl = import.meta.env.VITE_IOS_APP_URL;
  const nextPreference = THEME_CYCLE[(THEME_CYCLE.indexOf(themePreference) + 1) % THEME_CYCLE.length];

  return (
    <main className="convo-mobile-download min-h-[100dvh] overflow-hidden bg-background px-5 py-5 text-foreground">
      <div className="mx-auto flex min-h-[calc(100dvh-2.5rem)] w-full max-w-sm flex-col">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandMark size="sm" className="h-10 w-10 rounded-xl bg-raised p-1 shadow-none" imageClassName="scale-[1.22]" />
            <div>
              <p className="font-display text-base font-semibold leading-none text-foreground">{APP_NAME}</p>
              <p className="mt-1 text-xs text-muted">{APP_MOTTO}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setThemePreference(nextPreference);
              SoundManager.playUIClick();
            }}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-raised text-foreground transition-opacity hover:opacity-80"
            aria-label={`Theme: ${themePreference}. Click to switch to ${nextPreference}.`}
            title={`Theme: ${themePreference}`}
          >
            {themePreference === "dark" ? (
              <Moon className="h-4 w-4 text-primary" />
            ) : themePreference === "light" ? (
              <SunMedium className="h-4 w-4 text-accent" />
            ) : (
              <Monitor className="h-4 w-4 text-primary" />
            )}
          </button>
        </header>

        <section className="flex flex-1 flex-col justify-center py-10">
          <div className="mb-7 flex h-72 items-center justify-center rounded-2xl border border-border bg-raised">
            <div className="relative h-56 w-32 rounded-2xl border border-border bg-surface p-2 shadow-[var(--app-shadow)]">
              <div className="mb-3 h-1.5 w-12 rounded-md bg-border" />
              <div className="space-y-2">
                <div className="h-9 rounded-lg border border-border bg-raised" />
                <div className="h-9 rounded-lg border border-border bg-raised" />
                <div className="h-9 rounded-lg border border-transparent bg-primary" />
              </div>
              <div className="absolute bottom-3 left-2 right-2 flex gap-1">
                <span className="h-7 flex-1 rounded-md bg-primary" />
                <span className="h-7 flex-1 rounded-md bg-raised" />
                <span className="h-7 flex-1 rounded-md bg-raised" />
              </div>
            </div>
          </div>

          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Mobile app required</p>
          <h1 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-normal text-foreground">
            {APP_MOTTO}
          </h1>
          <p className="mt-4 text-sm leading-6 text-muted">
            Use {APP_NAME} on the mobile app for chats, calls, status, and linked-device login.
          </p>

          <div className="mt-7 grid gap-3">
            {androidUrl ? (
              <a
                href={androidUrl}
                className="inline-flex h-12 items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90"
              >
                Download Android
              </a>
            ) : (
              <span className="inline-flex h-12 items-center justify-center rounded-xl border border-border bg-raised px-5 text-sm font-semibold text-muted">
                Android build pending
              </span>
            )}
            {iosUrl ? (
              <a
                href={iosUrl}
                className="inline-flex h-12 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-bold text-foreground transition-opacity hover:opacity-85"
              >
                iPhone app
              </a>
            ) : (
              <span className="inline-flex h-12 items-center justify-center rounded-xl border border-border bg-raised px-5 text-sm font-semibold text-muted opacity-70">
                iOS build pending
              </span>
            )}
          </div>
        </section>

        <footer className="flex items-center justify-center gap-4 pb-2 text-xs text-muted">
          <a href="/privacy-policy.html" className="transition-opacity hover:text-foreground">Privacy</a>
          <a href="/terms-of-service.html" className="transition-opacity hover:text-foreground">Terms</a>
        </footer>
      </div>
    </main>
  );
}
