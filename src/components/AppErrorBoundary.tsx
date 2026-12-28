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
        <main className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-background px-5 py-10 text-foreground sm:px-8">
          <section className="relative z-10 w-full max-w-lg overflow-hidden rounded-[2rem] border border-border bg-surface shadow-[var(--app-shadow)]">
            <div className="h-1.5 bg-danger" />
            <div className="px-6 py-8 text-center sm:px-10 sm:py-10">
              <div className="mx-auto flex w-fit items-center justify-center rounded-2xl border border-border bg-raised p-3">
                <BrandMark className="h-12 w-12" />
              </div>
              <div className="mt-7 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-danger">
                <ShieldAlert aria-hidden="true" className="h-4 w-4" />
                <span>Workspace interrupted</span>
              </div>
              <h1 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">ConvoSphere needs a quick refresh</h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">The error was captured for review. Reload the workspace to restore your conversations and continue securely.</p>
              <div className="mt-6 rounded-2xl border border-border bg-raised px-4 py-3 text-left">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Reference</p>
                <p className="mt-1 break-all font-mono text-xs text-foreground">{eventId ? eventId.slice(0, 12) : "Unavailable"}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetErrorBoundary();
                  window.location.reload();
                }}
                className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-[transform,opacity] hover:-translate-y-0.5 hover:opacity-92"
              >
                <RefreshCw aria-hidden="true" className="h-4 w-4" />
                Reload workspace
              </button>
              <p className="mt-4 text-xs text-muted">Your session will be restored when possible.</p>
              {import.meta.env.DEV && error instanceof Error && (
                <details className="mt-5 text-left">
                  <summary className="cursor-pointer text-xs font-medium text-muted">Developer details</summary>
                  <pre className="mt-2 max-h-32 overflow-auto rounded-xl border border-border bg-raised p-3 text-[10px] leading-4 text-muted">{error.message}</pre>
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
