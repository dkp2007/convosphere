import { CheckCircle2, Loader2, MessageSquareText, ShieldCheck, Smartphone } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { supabase } from "../lib/supabaseClient";
import { useAuthContext } from "../contexts/AuthContext";
import LegalPolicyDialog from "./LegalPolicyDialog";

type PolicyKind = "terms" | "privacy";

function normalizePhone(value: string) {
  const trimmed = value.trim().replace(/[\s().-]/g, "");
  return trimmed.startsWith("+") ? trimmed : `+${trimmed}`;
}

export default function VerifiedEnrollmentPanel() {
  const { pendingEnrollment, completeEnrollment, signOut } = useAuthContext();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(Boolean(pendingEnrollment?.phoneVerified));
  const [acceptedTerms, setAcceptedTerms] = useState(Boolean(pendingEnrollment?.termsAccepted));
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(Boolean(pendingEnrollment?.privacyAccepted));
  const [legalDialog, setLegalDialog] = useState<PolicyKind | null>(null);
  const [busy, setBusy] = useState(false);

  const requestPhoneCode = async () => {
    const normalizedPhone = normalizePhone(phone);
    if (!/^\+[1-9][0-9]{7,14}$/.test(normalizedPhone)) {
      toast.error("Enter a valid mobile number with country code, for example +919876543210.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ phone: normalizedPhone });
      if (error) throw error;
      setPhone(normalizedPhone);
      setCode("");
      setCodeSent(true);
      toast.success("A six-digit code was sent to your mobile number.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send the mobile verification code.");
    } finally {
      setBusy(false);
    }
  };

  const verifyPhoneCode = async () => {
    const normalizedPhone = normalizePhone(phone);
    const token = code.replace(/\D/g, "");
    if (token.length !== 6) {
      toast.error("Enter the six-digit code sent to your mobile number.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ phone: normalizedPhone, token, type: "phone_change" });
      if (error) throw error;
      setPhoneVerified(true);
      toast.success("Mobile number verified.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not verify that mobile code.");
    } finally {
      setBusy(false);
    }
  };

  const finishEnrollment = async () => {
    if (!pendingEnrollment?.emailVerified) {
      toast.error("Verify your email address with Supabase before finishing enrollment.");
      return;
    }
    if (!phoneVerified) {
      toast.error("Verify your mobile number before continuing.");
      return;
    }
    if (!acceptedTerms || !acceptedPrivacy) {
      toast.error("Accept the Terms of Service and Privacy Policy to continue.");
      return;
    }
    setBusy(true);
    try {
      await completeEnrollment(acceptedTerms, acceptedPrivacy);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not complete verified enrollment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="convo-auth-page flex min-h-[100dvh] items-center justify-center bg-[#f7f9fc] px-4 py-6 text-[var(--app-text)]">
      <section className="w-full max-w-xl rounded-2xl border border-[var(--app-border)] bg-[var(--app-panel-strong)] p-5 shadow-[0_24px_60px_rgba(16,24,40,0.12)] sm:p-7">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent)]/15 text-[var(--app-accent)]"><ShieldCheck className="h-6 w-6" /></div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--app-accent)]">Verified enrollment</p>
            <h1 className="mt-1 text-2xl font-semibold text-[var(--app-text)]">Secure your ConvoSphere identity.</h1>
            <p className="mt-2 text-sm leading-6 text-[var(--app-muted)]">Confirm your email, mobile number, and consent before we issue your private ConvoNumber.</p>
          </div>
        </div>

        <div className="mt-6 space-y-3">
          <div className="flex items-center gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] px-4 py-3">
            <CheckCircle2 className={`h-5 w-5 ${pendingEnrollment?.emailVerified ? "text-emerald-600" : "text-[var(--app-muted)]"}`} />
            <div><p className="text-sm font-semibold">Email verification</p><p className="text-xs text-[var(--app-muted)]">{pendingEnrollment?.emailVerified ? "Verified with your Supabase account." : "Complete the email confirmation sent by Supabase."}</p></div>
          </div>

          <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] p-4">
            <div className="flex gap-3"><Smartphone className={`mt-0.5 h-5 w-5 ${phoneVerified ? "text-emerald-600" : "text-[var(--app-accent)]"}`} /><div><p className="text-sm font-semibold">Mobile verification</p><p className="mt-0.5 text-xs leading-5 text-[var(--app-muted)]">Add a mobile number in international format. Supabase will send a six-digit SMS code.</p></div></div>
            {!phoneVerified ? (
              <div className="mt-4 space-y-3">
                <input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+919876543210" inputMode="tel" disabled={busy} className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-panel-strong)] px-3 py-2.5 text-sm outline-none transition focus:border-[var(--app-accent)]" />
                {codeSent ? <input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit SMS code" inputMode="numeric" autoComplete="one-time-code" disabled={busy} className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-panel-strong)] px-3 py-2.5 text-sm outline-none transition focus:border-[var(--app-accent)]" /> : null}
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => void requestPhoneCode()} className="rounded-xl border border-[var(--app-border)] px-3 py-2 text-sm font-semibold transition hover:bg-[var(--app-panel-strong)]">{codeSent ? "Resend code" : "Send mobile code"}</button>
                  {codeSent ? <button type="button" disabled={busy} onClick={() => void verifyPhoneCode()} className="rounded-xl bg-[var(--app-accent)] px-3 py-2 text-sm font-semibold text-white">Verify mobile</button> : null}
                </div>
              </div>
            ) : <p className="mt-3 text-xs font-semibold text-emerald-700">Mobile number verified.</p>}
          </div>

          <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] p-4">
            <div className="flex gap-3"><MessageSquareText className="mt-0.5 h-5 w-5 text-[var(--app-accent)]" /><div><p className="text-sm font-semibold">Your agreement</p><p className="mt-0.5 text-xs leading-5 text-[var(--app-muted)]">Please review and accept both documents. They open here without leaving your sign-up flow.</p></div></div>
            <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm text-[var(--app-text)]"><input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} className="mt-1 h-4 w-4 accent-[var(--app-accent)]" /><span>I accept the <button type="button" onClick={() => setLegalDialog("terms")} className="font-semibold text-[var(--app-accent)] underline">Terms of Service</button>.</span></label>
            <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm text-[var(--app-text)]"><input type="checkbox" checked={acceptedPrivacy} onChange={(event) => setAcceptedPrivacy(event.target.checked)} className="mt-1 h-4 w-4 accent-[var(--app-accent)]" /><span>I accept the <button type="button" onClick={() => setLegalDialog("privacy")} className="font-semibold text-[var(--app-accent)] underline">Privacy Policy</button>.</span></label>
          </div>
        </div>

        <button type="button" disabled={busy || !pendingEnrollment?.emailVerified || !phoneVerified || !acceptedTerms || !acceptedPrivacy} onClick={() => void finishEnrollment()} className="button-accent mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Complete verification and get my ConvoNumber
        </button>
        <button type="button" onClick={() => void signOut()} disabled={busy} className="mt-3 w-full text-xs font-semibold text-[var(--app-muted)] hover:text-[var(--app-text)]">Use a different account</button>
      </section>
      <LegalPolicyDialog kind={legalDialog} onClose={() => setLegalDialog(null)} />
    </main>
  );
}
