import { Moon, SunMedium } from "lucide-react";
import BrandMark from "./BrandMark";
import BrandWordmark from "./BrandWordmark";
import { useThemeContext } from "../contexts/ThemeContext";
import { APP_MOTTO, APP_NAME } from "../lib/brand";
import { SoundManager } from "../utils/sounds";
import { cn } from "../utils/cn";

export default function MobileAppDownloadPage() {
  const { theme, toggleTheme } = useThemeContext();
  const isLightTheme = theme === "light";
  const androidUrl = import.meta.env.VITE_ANDROID_APP_URL;
  const iosUrl = import.meta.env.VITE_IOS_APP_URL;

  return (
    <main className="convo-mobile-download min-h-[100dvh] overflow-hidden bg-app px-5 py-5 text-app">
      <div className="mx-auto flex min-h-[calc(100dvh-2.5rem)] w-full max-w-sm flex-col">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandMark size="sm" className="h-10 w-10 rounded-xl bg-panel-soft p-1 shadow-none" imageClassName="scale-[1.22]" />
            <div>
              <p className="font-display text-base font-semibold leading-none text-app">{APP_NAME}</p>
              <p className="mt-1 text-xs text-app-muted">{APP_MOTTO}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              toggleTheme();
              SoundManager.playUIClick();
            }}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-app bg-panel-soft text-app-muted transition hover:bg-panel-strong hover:text-app"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <SunMedium className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </header>

        <section className="flex flex-1 flex-col justify-center py-10">
          <div className="mb-7 flex h-72 items-center justify-center rounded-2xl border border-app bg-panel-soft">
            <div className="relative h-56 w-32 rounded-2xl border border-app bg-[var(--app-panel)] p-2 shadow-[0_14px_38px_rgba(0,0,0,0.16)]">
              <div className="mb-3 h-1.5 w-12 rounded-md bg-app-muted/30" />
              <div className="space-y-2">
                <div className="h-9 rounded-lg border border-app bg-panel-soft" />
                <div className="h-9 rounded-lg border border-app bg-panel-soft" />
                <div className="h-9 rounded-lg border border-transparent bg-[var(--app-accent)]" />
              </div>
              <div className="absolute bottom-3 left-2 right-2 flex gap-1">
                <span className="h-7 flex-1 rounded-md bg-[var(--app-accent)]" />
                <span className="h-7 flex-1 rounded-md bg-panel-soft" />
                <span className="h-7 flex-1 rounded-md bg-panel-soft" />
              </div>
            </div>
          </div>

          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--app-accent)]">Mobile app required</p>
          <h1 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-normal text-app">
            {APP_MOTTO}
          </h1>
          <p className="mt-4 text-sm leading-6 text-app-muted">
            Use {APP_NAME} on the mobile app for chats, calls, status, and linked-device login.
          </p>

          <div className="mt-7 grid gap-3">
            {androidUrl ? (
              <a
                href={androidUrl}
                className="button-accent inline-flex h-12 items-center justify-center rounded-xl px-5 text-sm font-bold shadow-sm"
              >
                Download Android
              </a>
            ) : (
              <span className="inline-flex h-12 items-center justify-center rounded-xl border border-app bg-panel-soft px-5 text-sm font-semibold text-app-muted">
                Android build pending
              </span>
            )}
            {iosUrl ? (
              <a
                href={iosUrl}
                className="inline-flex h-12 items-center justify-center rounded-xl border border-app bg-panel-strong px-5 text-sm font-bold text-app transition hover:bg-panel-soft"
              >
                iPhone app
              </a>
            ) : (
              <span className="inline-flex h-12 items-center justify-center rounded-xl border border-app bg-panel-soft px-5 text-sm font-semibold text-app-muted opacity-70">
                iOS build pending
              </span>
            )}
          </div>
        </section>

        <footer className="flex items-center justify-center gap-4 pb-2 text-xs text-app-muted">
          <a href="/privacy-policy.html" className="transition hover:text-app">Privacy</a>
          <a href="/terms-of-service.html" className="transition hover:text-app">Terms</a>
        </footer>
      </div>
    </main>
  );
}
