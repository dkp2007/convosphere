import { X } from "lucide-react";
import { useEffect } from "react";

type PolicyKind = "terms" | "privacy";

type LegalPolicyDialogProps = {
  kind: PolicyKind | null;
  onClose: () => void;
};

const POLICY_DETAILS: Record<PolicyKind, { title: string; source: string }> = {
  terms: {
    title: "Terms of Service",
    source: "/terms-of-service.html",
  },
  privacy: {
    title: "Privacy Policy",
    source: "/privacy-policy.html",
  },
};

export default function LegalPolicyDialog({ kind, onClose }: LegalPolicyDialogProps) {
  useEffect(() => {
    if (!kind) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [kind, onClose]);

  if (!kind) return null;
  const policy = POLICY_DETAILS[kind];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" role="presentation" onMouseDown={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-policy-title"
        className="flex h-[min(48rem,calc(100dvh-2rem))] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-panel-strong)] shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-4 border-b border-[var(--app-border)] px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--app-accent)]">ConvoSphere legal</p>
            <h2 id="legal-policy-title" className="mt-1 text-lg font-semibold text-[var(--app-text)]">{policy.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${policy.title}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--app-border)] text-[var(--app-text)] transition hover:bg-[var(--app-panel)]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </header>
        <iframe title={policy.title} src={policy.source} className="min-h-0 flex-1 bg-white" />
      </section>
    </div>
  );
}
