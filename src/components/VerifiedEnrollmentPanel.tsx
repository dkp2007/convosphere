import { CheckCircle2, Loader2 } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useAuthContext } from "../contexts/AuthContext";
import BrandWordmark from "./BrandWordmark";
import LegalPolicyDialog from "./LegalPolicyDialog";

type PolicyKind = "terms" | "privacy";

export default function VerifiedEnrollmentPanel() {
  const { pendingEnrollment, completeEnrollment, signOut } = useAuthContext();
  const [acceptedConsent, setAcceptedConsent] = useState(
    Boolean(pendingEnrollment?.termsAccepted && pendingEnrollment?.privacyAccepted)
  );
  const [legalDialog, setLegalDialog] = useState<PolicyKind | null>(null);
  const [busy, setBusy] = useState(false);
  const email = pendingEnrollment?.email || "your email address";

  const finishEnrollment = async () => {
    if (!pendingEnrollment?.emailVerified) {
      toast.error("Verify your email address before continuing.");
      return;
    }
    if (!acceptedConsent) {
      toast.error("Accept the Terms of Service and Privacy Policy to continue.");
      return;
    }
    setBusy(true);
    try {
      await completeEnrollment(true, true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not complete enrollment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="convo-auth-page flex min-h-[100dvh] items-center justify-center bg-app px-4 py-5 text-[var(--app-text)]">
      <section className="w-full max-w-[420px] rounded-2xl border border-[var(--app-border)] bg-[var(--app-panel-strong)] p-8 shadow-[0_24px_60px_rgba(16,24,40,0.12)]">
        <div className="flex justify-center"><BrandWordmark className="w-44" /></div>
        <h1 className="mt-8 text-center text-3xl font-semibold tracking-tight text-[var(--app-text)]">One last step</h1>
        <p className="mt-3 text-center text-sm leading-6 text-[var(--app-muted)]">Accept the terms to get your private ConvoNumber.</p>
        <div className="mt-7 flex items-center gap-2 text-sm text-[var(--app-text)]">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <span>Email verified: <span className="font-semibold">{email}</span></span>
        </div>
        <label className="mt-6 flex cursor-pointer items-start gap-3 text-sm leading-6 text-[var(--app-text)]">
          <input type="checkbox" checked={acceptedConsent} onChange={(event) => setAcceptedConsent(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[var(--app-accent)]" />
          <span>I agree to the <button type="button" onClick={() => setLegalDialog("terms")} className="font-semibold text-[var(--app-accent)] underline underline-offset-2">Terms of Service</button> and <button type="button" onClick={() => setLegalDialog("privacy")} className="font-semibold text-[var(--app-accent)] underline underline-offset-2">Privacy Policy</button></span>
        </label>
        <button type="button" disabled={busy || !pendingEnrollment?.emailVerified || !acceptedConsent} onClick={() => void finishEnrollment()} aria-busy={busy} className="button-accent mt-7 flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-primary-foreground transition disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {busy ? "Getting your ConvoNumber..." : "Get my ConvoNumber"}
        </button>
        <button type="button" onClick={() => void signOut()} disabled={busy} className="mt-5 block w-full text-center text-xs font-semibold text-[var(--app-muted)] transition hover:text-[var(--app-text)] disabled:opacity-50">Use a different account</button>
      </section>
      <LegalPolicyDialog kind={legalDialog} onClose={() => setLegalDialog(null)} />
    </main>
  );
}
