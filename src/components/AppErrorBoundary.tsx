import type { ReactNode } from "react";
import * as Sentry from "@sentry/react";
import { RefreshCw, ShieldAlert } from "lucide-react";
import BrandMark from "./BrandMark";

export default function AppErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <Sentry.ErrorBoundary
      beforeCapture={(scope, _error, componentStack) => {
        scope.setTag("source", "react_error_boundary");
        scope.setContext("react", { componentStack });
      }}
      fallbackRender={({ error, eventId, resetErrorBoundary }) => (
        <main className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-app px-5 py-10 text-app sm:px-8">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute left-1/2 top-1/3 h-[28rem] w-[28rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(229,57,85,0.12),rgba(37,99,235,0.08)_42%,transparent_70%)] blur-3xl" />
            <div className="absolute -left-24 bottom-[-8rem] h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(37,99,235,0.12),transparent_68%)] blur-2xl" />
          </div>
          <section className="relative z-10 w-full max-w-lg overflow-hidden rounded-[2rem] border border-app bg-panel-soft shadow-[0_24px_70px_rgba(29,53,87,0.14)]">
            <div className="h-1.5 bg-[linear-gradient(90deg,#e53955,#8b5cf6,#2563eb)]" />
            <div className="px-6 py-8 text-center sm:px-10 sm:py-10">
              <div className="mx-auto flex w-fit items-center justify-center rounded-2xl border border-[var(--app-accent)]/20 bg-[var(--app-accent-soft)] p-3">
                <BrandMark className="h-12 w-12" />
              </div>
              <div className="mt-7 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[var(--app-accent)]">
                <ShieldAlert aria-hidden="true" className="h-4 w-4" />
                <span>Workspace interrupted</span>
              </div>
              <h1 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-app sm:text-3xl">ConvoSphere needs a quick refresh</h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-app-muted">The error was captured for review. Reload the workspace to restore your conversations and continue securely.</p>
              <div className="mt-6 rounded-2xl border border-app bg-[var(--app-bg-soft)] px-4 py-3 text-left">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-app-muted">Reference</p>
                <p className="mt-1 break-all font-mono text-xs text-app">{eventId ? eventId.slice(0, 12) : "Unavailable"}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetErrorBoundary();
                  window.location.reload();
                }}
                className="button-accent mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5"
              >
                <RefreshCw aria-hidden="true" className="h-4 w-4" />
                Reload workspace
              </button>
              <p className="mt-4 text-xs text-app-muted">Your session will be restored when possible.</p>
              {import.meta.env.DEV && error instanceof Error && (
                <details className="mt-5 text-left">
                  <summary className="cursor-pointer text-xs font-medium text-app-muted">Developer details</summary>
                  <pre className="mt-2 max-h-32 overflow-auto rounded-xl bg-black/5 p-3 text-[10px] leading-4 text-app-muted dark:bg-white/5">{error.message}</pre>
                </details>
              )}
            </div>
          </section>
        </main>
      )}
    >
      {children}
    </Sentry.ErrorBoundary>
  );
}
