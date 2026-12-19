import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "../lib/supabaseBackend";
import { motion } from "framer-motion";
import {
  AtSign,
  Download,
  Fingerprint,
  Chrome,
  ExternalLink,
  Mail,
  Loader2,
  Moon,
  QrCode,
  SunMedium,
  UserCircle2,
} from "lucide-react";
import QRCode from "qrcode";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { z } from "zod";
import { api } from "../lib/supabaseApi";
import { APP_MOTTO, APP_NAME } from "../lib/brand";
import BrandWordmark from "../components/BrandWordmark";
import VerifiedEnrollmentPanel from "../components/VerifiedEnrollmentPanel";
import LegalPolicyDialog from "../components/LegalPolicyDialog";
import type { Id } from "../lib/supabaseTypes";
import { resetSupabaseCaptcha, SupabaseCaptcha } from "../components/SupabaseCaptcha";
import { useAuthContext } from "../contexts/AuthContext";
import { useThemeContext } from "../contexts/ThemeContext";
import { captureAppException, getUserFacingErrorMessage } from "../lib/errorMonitoring";
import { cn } from "../utils/cn";
import { getDeviceName, getOrCreateDeviceId } from "../utils/deviceIdentity";
import { getClientSecurityContext } from "../utils/securityTelemetry";

type QrLoginRequest = {
  requestId: Id<"qrLoginRequests">;
  secret: string;
  expiresAt: number;
  payload: string;
};

type AuthFormValues = {
  email: string;
  displayName: string;
  password: string;
  companyWebsite?: string;
};

type QrLoginStatus = {
  status?: "pending" | "approved" | "claimed" | "expired";
  expiresAt?: number;
};

type CreateQrLoginRequestResult = {
  requestId: Id<"qrLoginRequests">;
  secret: string;
  expiresAt: number;
  status: "pending";
};

type ClaimQrLoginResult = {
  sessionToken: string;
  user?: { displayName?: string | null };
};

const QR_LOGIN_REFRESH_MS = 1000;
const QR_LOGIN_TTL_MS = 1000 * 60;
const QR_LOGIN_AUTO_REFRESH_LEAD_MS = 2000;
const QR_LOGIN_CREATE_TIMEOUT_MS = 10000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string) {
  let timeoutId: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = window.setTimeout(() => reject(new Error(message)), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => window.clearTimeout(timeoutId));
}

export default function AuthPage() {
  const {
    completeQrSignIn,
    resendMagicLink,
    signIn,
    signInWithMagicLink,
    signInWithSupabaseGoogle,
    signUp,
    pendingEnrollment,
  } = useAuthContext();
  const { theme, toggleTheme } = useThemeContext();
  const createQrLoginRequest = useMutation<Record<string, unknown>, CreateQrLoginRequestResult>(api.qrLogin.createQrLoginRequest);
  const claimQrLogin = useMutation<Record<string, unknown>, ClaimQrLoginResult>(api.qrLogin.claimQrLogin);
  const [isLogin, setIsLogin] = useState(true);
  const [authMethod, setAuthMethod] = useState<"password" | "magic" | "qr">("qr");
  const [formStartedAt, setFormStartedAt] = useState(Date.now());
  const [loading, setLoading] = useState(false);
  const [signupTermsAccepted, setSignupTermsAccepted] = useState(false);
  const [signupPrivacyAccepted, setSignupPrivacyAccepted] = useState(false);
  const [legalDialog, setLegalDialog] = useState<"terms" | "privacy" | null>(null);
  const [captchaToken, setCaptchaToken] = useState("");
  const [lastMagicEmail, setLastMagicEmail] = useState("");
  const [magicResendAvailableAt, setMagicResendAvailableAt] = useState(0);
  const [qrRequest, setQrRequest] = useState<QrLoginRequest | null>(null);
  const [qrImageUrl, setQrImageUrl] = useState("");
  const [qrError, setQrError] = useState("");
  const [qrBackendReady, setQrBackendReady] = useState(false);
  const [isCreatingQr, setIsCreatingQr] = useState(false);
  const [isClaimingQr, setIsClaimingQr] = useState(false);
  const [qrClock, setQrClock] = useState(Date.now());
  const latestQrRequestIdRef = useRef<string | null>(null);
  const isLightTheme = theme === "light";
  const shouldShowQrLogin = isLogin && authMethod === "qr";
  const isQrLoginMode = isLogin && authMethod === "qr";
  const androidAppUrl = import.meta.env.VITE_ANDROID_APP_URL as string | undefined;
  const iosAppUrl = import.meta.env.VITE_IOS_APP_URL as string | undefined;
  const qrStatus = useQuery<QrLoginStatus>(
    api.qrLogin.getQrLoginStatus,
    qrRequest && qrBackendReady ? { requestId: qrRequest.requestId, secret: qrRequest.secret } : "skip",
    shouldShowQrLogin ? QR_LOGIN_REFRESH_MS : 30000
  );
  const authFormSchema = useMemo(
    () =>
      z
        .object({
          email: z.string().trim().min(1, "Email address is required.").email("Invalid email format."),
          displayName: z.string().trim(),
          password:
            authMethod === "magic" || authMethod === "qr"
              ? z.string()
              : z.string().min(8, "Password must be at least 8 characters."),
          companyWebsite: z.string().optional().default(""),
        })
        .superRefine((values, context) => {
          if (!isLogin && values.displayName.length < 2) {
            context.addIssue({
              code: z.ZodIssueCode.custom,
              path: ["displayName"],
              message: "Name must be at least 2 characters.",
            });
          }
        }),
    [authMethod, isLogin]
  );
  const {
    formState: { errors },
    getValues,
    handleSubmit: handleFormSubmit,
    register,
    reset,
    watch,
  } = useForm<AuthFormValues>({
    defaultValues: {
      email: "",
      displayName: "",
      password: "",
      companyWebsite: "",
    },
    mode: "onChange",
    resolver: zodResolver(authFormSchema),
  });
  const watchedEmail = watch("email");
  const canResendMagicLink = Boolean(lastMagicEmail) && Date.now() >= magicResendAvailableAt;

  useEffect(() => {
    const interval = window.setInterval(() => setQrClock(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const refreshQrLogin = useCallback(async () => {
    if (!shouldShowQrLogin) return;
    setIsCreatingQr(true);
    setQrError("");
    setQrRequest(null);
    setQrImageUrl("");
    setQrBackendReady(false);
    setQrClock(Date.now());
    try {
      const requestId = crypto.randomUUID() as Id<"qrLoginRequests">;
      const secret = `${crypto.randomUUID()}${crypto.randomUUID().replaceAll("-", "")}`;
      const expiresAt = Date.now() + QR_LOGIN_TTL_MS;
      const compactToken = `${requestId}.${secret}`;
      const payload = `${window.location.origin}/?qrLogin=${encodeURIComponent(compactToken)}`;
      latestQrRequestIdRef.current = requestId;
      const imageUrl = await QRCode.toDataURL(payload, {
        width: 320,
        margin: 2,
        errorCorrectionLevel: "H",
        color: {
          dark: isLightTheme ? "#1e2730" : "#ffffff",
          light: isLightTheme ? "#00000000" : "#162336",
        },
      });
      setQrRequest({
        requestId,
        secret,
        expiresAt,
        payload,
      });
      setQrImageUrl(imageUrl);
      setQrClock(Date.now());
      setIsCreatingQr(false);

      window.setTimeout(() => {
        void withTimeout(
          createQrLoginRequest({
            requestId,
            secret,
            requesterDeviceId: getOrCreateDeviceId(),
            requesterDeviceName: getDeviceName(),
            requesterUserAgent: navigator.userAgent,
            requesterPlatform: navigator.platform,
            requesterOrigin: window.location.origin,
          }),
          QR_LOGIN_CREATE_TIMEOUT_MS,
          "QR login is taking too long. Try a new code."
        )
          .then(async (result) => {
            if (latestQrRequestIdRef.current !== requestId) return;
            const backendExpiresAt = Number(result.expiresAt);
            const localExpiresAt = Date.now() + QR_LOGIN_TTL_MS;
            const safeExpiresAt = Number.isFinite(backendExpiresAt) && backendExpiresAt > Date.now()
              ? Math.min(backendExpiresAt, localExpiresAt)
              : localExpiresAt;
            const activatedRequestId = (result.requestId || requestId) as Id<"qrLoginRequests">;
            const activatedSecret = result.secret || secret;
            const activatedPayload = `${window.location.origin}/?qrLogin=${encodeURIComponent(`${activatedRequestId}.${activatedSecret}`)}`;
            if (activatedPayload !== payload) {
              const activatedImageUrl = await QRCode.toDataURL(activatedPayload, {
                width: 320,
                margin: 2,
                errorCorrectionLevel: "H",
                color: {
                  dark: isLightTheme ? "#1e2730" : "#ffffff",
                  light: isLightTheme ? "#00000000" : "#162336",
                },
              });
              if (latestQrRequestIdRef.current !== requestId) return;
              setQrImageUrl(activatedImageUrl);
            }
            latestQrRequestIdRef.current = activatedRequestId;
            setQrRequest({
              requestId: activatedRequestId,
              secret: activatedSecret,
              expiresAt: safeExpiresAt,
              payload: activatedPayload,
            });
            setQrBackendReady(true);
            setQrClock(Date.now());
          })
          .catch((error) => {
            if (latestQrRequestIdRef.current !== requestId) return;
            captureAppException(error, { source: "auth_qr_create" });
            setQrError(getUserFacingErrorMessage(error, "Could not create QR code."));
            setQrBackendReady(false);
          });
      }, 0);
    } catch (error) {
      captureAppException(error, { source: "auth_qr_create" });
      setQrError(getUserFacingErrorMessage(error, "Could not create QR code."));
      setQrBackendReady(false);
      setIsCreatingQr(false);
    }
  }, [createQrLoginRequest, shouldShowQrLogin]);

  useEffect(() => {
    if (!shouldShowQrLogin) return;
    if (qrRequest && qrRequest.expiresAt > Date.now()) return;
    void refreshQrLogin();
  }, [shouldShowQrLogin, qrRequest, refreshQrLogin]);

  useEffect(() => {
    if (!qrRequest || qrStatus?.status !== "approved" || isClaimingQr) return;
    setIsClaimingQr(true);
    void claimQrLogin({
      requestId: qrRequest.requestId,
      secret: qrRequest.secret,
    })
      .then((result) => {
        completeQrSignIn(result.sessionToken, result.user?.displayName);
      })
      .catch((error) => {
        captureAppException(error, { source: "auth_qr_claim" });
        setQrError(getUserFacingErrorMessage(error, "QR login could not be completed."));
      })
      .finally(() => setIsClaimingQr(false));
  }, [claimQrLogin, completeQrSignIn, isClaimingQr, qrRequest, qrStatus?.status]);

  useEffect(() => {
    if (!shouldShowQrLogin || !qrRequest || isCreatingQr) return;
    if (qrRequest.expiresAt - qrClock > QR_LOGIN_AUTO_REFRESH_LEAD_MS && qrStatus?.status !== "expired") return;
    void refreshQrLogin();
  }, [isCreatingQr, qrClock, qrRequest, qrStatus?.status, refreshQrLogin, shouldShowQrLogin]);

  useEffect(() => {
    if (!shouldShowQrLogin || qrRequest || isCreatingQr) return;
    const retry = window.setTimeout(() => {
      void refreshQrLogin();
    }, 4000);
    return () => window.clearTimeout(retry);
  }, [isCreatingQr, qrError, qrRequest, refreshQrLogin, shouldShowQrLogin]);

  const handleSubmit = async (values: AuthFormValues) => {
    if (!isLogin && (!signupTermsAccepted || !signupPrivacyAccepted)) {
      toast.error("Review and accept the Terms of Service and Privacy Policy to create an account.");
      return;
    }
    setLoading(true);
    const clientContext = getClientSecurityContext(formStartedAt, values.companyWebsite ?? "");
    const email = values.email.trim();
    const displayName = values.displayName.trim();

    try {
      if (authMethod === "magic") {
        await signInWithMagicLink(email, captchaToken || undefined);
        setLastMagicEmail(email);
        setMagicResendAvailableAt(Date.now() + 60000);
      } else if (isLogin) {
        await signIn(email, values.password, clientContext, captchaToken || undefined);
      } else {
        await signUp(email, values.password, displayName, clientContext, captchaToken || undefined);
      }
      resetSupabaseCaptcha();
      setCaptchaToken("");
    } catch (error) {
      captureAppException(error, {
        source: isLogin ? "auth_sign_in" : "auth_sign_up",
        authMethod,
        emailDomain: email.split("@")[1] ?? "",
      });
      toast.error(getUserFacingErrorMessage(error, "Authentication failed."));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!watchedEmail.trim()) {
      toast.error("Please enter your email address first.");
      return;
    }
    try {
      await signInWithMagicLink(watchedEmail.trim(), captchaToken || undefined);
      setLastMagicEmail(watchedEmail.trim());
      setMagicResendAvailableAt(Date.now() + 60000);
      resetSupabaseCaptcha();
      setCaptchaToken("");
    } catch (error) {
      captureAppException(error, {
        source: "auth_magic_link",
        action: "forgot_password",
        emailDomain: watchedEmail.trim().split("@")[1] ?? "",
      });
      toast.error(getUserFacingErrorMessage(error, "Could not send the magic link."));
    }
  };

  const handleResendMagicLink = async () => {
    const email = (lastMagicEmail || watchedEmail).trim();
    if (!email) {
      toast.error("Enter your email first.");
      return;
    }
    if (!canResendMagicLink) {
      toast.error("Please wait a minute before resending.");
      return;
    }
    setLoading(true);
    try {
      await resendMagicLink(email, captchaToken || undefined);
      setLastMagicEmail(email);
      setMagicResendAvailableAt(Date.now() + 60000);
      resetSupabaseCaptcha();
      setCaptchaToken("");
    } catch (error) {
      captureAppException(error, {
        source: "auth_magic_link",
        action: "resend",
        emailDomain: email.split("@")[1] ?? "",
      });
      toast.error(getUserFacingErrorMessage(error, "Could not resend the magic link."));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!isLogin && (!signupTermsAccepted || !signupPrivacyAccepted)) {
      toast.error("Review and accept the Terms of Service and Privacy Policy to create an account.");
      return;
    }
    setLoading(true);
    try {
      await signInWithSupabaseGoogle(captchaToken || undefined);
      resetSupabaseCaptcha();
      setCaptchaToken("");
    } catch (error) {
      captureAppException(error, {
        source: "auth_google_oauth",
        authMethod,
      });
      toast.error(getUserFacingErrorMessage(error, "Could not start Google sign-in."));
      setLoading(false);
    }
  };

  const authSteps = isQrLoginMode
    ? ["Open ConvoSphere.", "Go to linked devices.", "Scan this code."]
    : isLogin
      ? ["Use your account email.", "Enter your password.", "Continue securely."]
      : ["Add your name.", "Set email and password.", "Start your workspace."];
  const authTitle = isQrLoginMode ? "Scan to log in" : isLogin ? "Log in" : "Create account";

  if (pendingEnrollment) return <VerifiedEnrollmentPanel />;

  return (
    <div
      className="convo-auth-page fade-slide-enter relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-app px-4 py-5 text-app sm:px-6 lg:px-8"
    >
      <div
        className={cn(
          "absolute inset-0",
          isLightTheme
            ? "bg-[radial-gradient(circle_at_20%_25%,rgba(223,86,56,0.08),transparent_45%),linear-gradient(135deg,#f5eddf_0%,#eee1ca_55%,#f5eddf_100%)]"
            : "bg-[radial-gradient(circle_at_15%_20%,rgba(255,92,119,0.14),transparent_38%),radial-gradient(circle_at_85%_80%,rgba(56,189,248,0.12),transparent_40%),linear-gradient(135deg,#131e2e_0%,#0d1520_58%,#162336_100%)]"
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 z-[2]",
          isLightTheme
            ? "bg-[linear-gradient(90deg,rgba(225,29,72,0.05),transparent_32%,rgba(8,145,178,0.04))]"
            : "bg-[linear-gradient(90deg,rgba(225,29,72,0.08),transparent_34%,rgba(8,145,178,0.05))]"
        )}
      />

      <main
        className={cn(
          "relative z-10 grid w-full items-center gap-6",
          "max-w-5xl"
        )}
      >
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-full"
      >
        <div
          data-auth-panel
          className={cn(
            "mx-auto w-full rounded-2xl border border-[var(--app-border)] bg-[var(--app-panel-strong)] p-5 shadow-[var(--app-shadow)] backdrop-blur-xl sm:p-6",
            "max-w-6xl lg:p-10",
            isLightTheme ? "shadow-[0_24px_60px_rgba(16,24,40,0.10)]" : "shadow-[0_28px_70px_rgba(0,0,0,0.36)]"
          )}
        >
        <div className="mb-5 flex items-center justify-between gap-3">
          <BrandWordmark className="w-48 sm:w-56" imageClassName="max-h-10" />
          <button
            type="button"
            onClick={() => {
              toggleTheme();
              SoundManager.playUIClick();
            }}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] text-[var(--app-text)] transition hover:bg-[var(--app-panel-strong)]"
          >
            {theme === "dark" ? (
              <SunMedium aria-hidden="true" className="h-4 w-4" />
            ) : (
              <Moon aria-hidden="true" className="h-4 w-4" />
            )}
          </button>
        </div>
        <div className="space-y-6 pt-2">
          <div className="flex flex-col gap-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--app-text)]">ConvoSphere apps</p>
              <p className="mt-1 text-xs text-[var(--app-muted)]">Install the app, then link this browser.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">{androidAppUrl ? (
                <a href={androidAppUrl} target="_blank" rel="noreferrer" className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-panel-strong)] px-4 text-sm font-semibold text-[var(--app-text)] transition hover:border-[var(--app-accent)] hover:text-[var(--app-accent)]">
                  Android <Download aria-hidden="true" className="h-4 w-4" />
                </a>
              ) : (
                <span className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] px-4 text-sm font-semibold text-[var(--app-muted)]">Android pending</span>
              )}
              {iosAppUrl ? (
                <a
                  href={iosAppUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--app-text)] px-4 text-sm font-bold text-[var(--app-panel)] transition hover:scale-[1.02]"
                >
                  iOS
                  <Download aria-hidden="true" className="h-4 w-4" />
                </a>
              ) : (
                <span className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-[var(--app-border)] px-4 text-sm font-semibold text-[var(--app-muted)]">
                  iOS pending
                </span>
              )}
            </div>
          </div>

          <div className="grid gap-7 md:grid-cols-[minmax(0,1fr)_20rem] md:items-center lg:gap-10">
            <div>
              <h1 className="text-4xl font-semibold leading-tight text-[var(--app-text)]">{authTitle}</h1>
              <div className="mt-8 space-y-0 text-[var(--app-text)]">
                {authSteps.map((step, index, steps) => (
                  <div key={step} className="grid grid-cols-[2.25rem_1fr] gap-4">
                    <div className="flex flex-col items-center">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--app-border)] bg-[var(--app-panel)] text-sm font-semibold">
                        {index + 1}
                      </span>
                      {index < steps.length - 1 ? <span className="h-9 w-px bg-[var(--app-border)]" /> : null}
                    </div>
                    <p className="pt-1 text-base leading-7 text-[var(--app-text)]">{step}</p>
                  </div>
                ))}
              </div>
              <div className="mt-10 flex w-full max-w-full flex-wrap items-center gap-x-5 gap-y-3 text-xs font-semibold sm:text-sm md:mt-12">
                {isQrLoginMode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin(true);
                      setAuthMethod("password");
                      setFormStartedAt(Date.now());
                    }}
                    className="inline-flex max-w-full items-center gap-1 whitespace-nowrap border-b-2 border-[var(--app-accent)] pb-1 text-[var(--app-text)] transition hover:text-[var(--app-accent)]"
                  >
                    Log in with email / phone
                    <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin(true);
                      setAuthMethod("qr");
                      setFormStartedAt(Date.now());
                    }}
                    className="inline-flex max-w-full items-center gap-1 whitespace-nowrap border-b-2 border-[var(--app-accent)] pb-1 text-[var(--app-text)] transition hover:text-[var(--app-accent)]"
                  >
                    Use QR code
                    <QrCode aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsLogin((current) => !current);
                    setAuthMethod("password");
                    setFormStartedAt(Date.now());
                    reset({
                      email: getValues("email"),
                      displayName: "",
                      password: "",
                      companyWebsite: "",
                    });
                  }}
                  className="inline-flex max-w-full items-center gap-1 whitespace-nowrap border-b-2 border-[var(--app-accent)] pb-1 text-[var(--app-text)] transition hover:text-[var(--app-accent)]"
                >
                  {isLogin ? "Create account" : "Sign in"}
                  <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {isQrLoginMode ? (
            <div className={cn("mx-auto aspect-square h-[20rem] w-[20rem] max-w-full rounded-2xl p-3 flex items-center justify-center md:ml-auto md:mr-0", isLightTheme ? "bg-white border border-[var(--app-border)] shadow-sm" : "bg-[#162336] border border-[var(--app-border)] shadow-lg")}>
              {qrImageUrl ? (
                <div className="relative h-full w-full flex items-center justify-center">
                  <img src={qrImageUrl} alt="ConvoSphere QR login code" className="block h-full w-full object-contain rounded-xl" />
                  <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 p-1 shadow-md backdrop-blur-sm">
                    <img src="/convosphere-logo-transparent.png" alt="" className="h-full w-full object-contain drop-shadow-sm" />
                  </span>
                </div>
              ) : (
                <div className="flex aspect-square items-center justify-center text-slate-500">
                  {isCreatingQr ? (
                    <Loader2 aria-hidden="true" className="h-7 w-7 animate-spin text-[var(--app-accent)]" />
                  ) : (
                    <QrCode aria-hidden="true" className="h-9 w-9" />
                  )}
                </div>
              )}
            </div>
            ) : (
        <form onSubmit={handleFormSubmit(handleSubmit)} className="w-full max-w-[20rem] justify-self-end space-y-2.5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-panel)] p-3.5 shadow-[0_10px_28px_rgba(15,23,42,0.05)]" noValidate>
          <input
            type="text"
            {...register("companyWebsite")}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hidden"
          />

          {authMethod === "password" ? (
            <>
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] px-4 py-3 text-sm font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-panel-strong)] disabled:opacity-70"
              >
                {loading ? (
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-[var(--app-accent)]" />
                ) : (
                  <Chrome aria-hidden="true" className="h-4 w-4 text-[var(--app-accent)]" />
                )}
                {isLogin ? "Continue with Google" : "Sign up with Google"}
              </button>
              <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.16em] text-[var(--app-muted)]">
                <div className="h-px flex-1 bg-[var(--app-border)]" />
                or use email
                <div className="h-px flex-1 bg-[var(--app-border)]" />
              </div>
            </>
          ) : null}

          {!isLogin && (
            <div>
              <label className="flex items-center gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] px-3 py-3 transition focus-within:border-[var(--app-accent)]">
                <span className="sr-only">Display name</span>
                <UserCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--app-muted)]" />
                <input
                  {...register("displayName")}
                  placeholder="Name"
                  disabled={loading}
                  aria-invalid={Boolean(errors.displayName)}
                  aria-describedby={errors.displayName ? "display-name-error" : undefined}
                  className="w-full bg-transparent text-sm text-[var(--app-text)] outline-none placeholder:text-[var(--app-muted)]"
                />
              </label>
              {errors.displayName ? (
                <p id="display-name-error" className="mt-1.5 text-xs font-medium text-[var(--app-accent)]">
                  {errors.displayName.message}
                </p>
              ) : null}
            </div>
          )}

          <div>
            <label className="flex items-center gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] px-3 py-3 transition focus-within:border-[var(--app-accent)]">
              <span className="sr-only">Email address</span>
              <AtSign aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--app-muted)]" />
              <input
                type="email"
                {...register("email")}
                placeholder="Email"
                disabled={loading}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
                className="w-full bg-transparent text-sm text-[var(--app-text)] outline-none placeholder:text-[var(--app-muted)]"
              />
            </label>
            {errors.email ? (
              <p id="email-error" className="mt-1.5 text-xs font-medium text-[var(--app-accent)]">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          {authMethod === "password" ? (
          <>
          <div>
            <label className="flex items-center gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] px-3 py-3 transition focus-within:border-[var(--app-accent)]">
              <span className="sr-only">Password</span>
              <Fingerprint aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--app-muted)]" />
              <input
                type="password"
                {...register("password")}
                placeholder="Password"
                disabled={loading}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "password-error" : undefined}
                className="w-full bg-transparent text-sm text-[var(--app-text)] outline-none placeholder:text-[var(--app-muted)]"
              />
            </label>
            {errors.password ? (
              <p id="password-error" className="mt-1.5 text-xs font-medium text-[var(--app-accent)]">
                {errors.password.message}
              </p>
            ) : null}
          </div>
          </>
          ) : (
            <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] px-3 py-3 text-sm text-[var(--app-muted)]">
              <span className="inline-flex items-center gap-2">
                <Mail aria-hidden="true" className="h-4 w-4" />
                We will email a secure sign-in link.
              </span>
            </div>
          )}

          {!isLogin ? (
            <section className="rounded-xl border border-[var(--app-border)] bg-[var(--app-panel-strong)] p-3 text-xs leading-5 text-[var(--app-muted)]" aria-label="Legal acceptance">
              <p className="font-medium text-[var(--app-text)]">Before creating an account, review and accept both documents.</p>
              <label className="mt-2 flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={signupTermsAccepted}
                  onChange={(event) => setSignupTermsAccepted(event.target.checked)}
                  disabled={loading}
                  className="mt-0.5 h-4 w-4 accent-[var(--app-accent)]"
                />
                <span>I accept the <button type="button" onClick={() => setLegalDialog("terms")} className="font-semibold text-[var(--app-accent)] underline underline-offset-2">Terms of Service</button>.</span>
              </label>
              <label className="mt-2 flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={signupPrivacyAccepted}
                  onChange={(event) => setSignupPrivacyAccepted(event.target.checked)}
                  disabled={loading}
                  className="mt-0.5 h-4 w-4 accent-[var(--app-accent)]"
                />
                <span>I accept the <button type="button" onClick={() => setLegalDialog("privacy")} className="font-semibold text-[var(--app-accent)] underline underline-offset-2">Privacy Policy</button>.</span>
              </label>
            </section>
          ) : null}

          <SupabaseCaptcha onToken={setCaptchaToken} theme={theme} />

          <button
            type="submit"
            disabled={loading}
            className="button-accent mt-1 w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-70 disabled:hover:scale-100"
          >
            {loading
              ? "Please wait..."
              : authMethod === "magic"
                ? "Send sign-in link"
                : isLogin
                  ? "Sign in"
                  : "Create account"}
          </button>
        </form>
        )}
          </div>

        <div className="mt-5 flex items-center justify-center gap-2 border-t border-[var(--app-border)] pt-4 text-[11px] text-[var(--app-muted)]">
          <a href="/terms-of-service.html" target="_blank" rel="noreferrer" className="hover:text-[var(--app-text)]">
            Terms
          </a>
          <span aria-hidden="true">/</span>
          <a href="/privacy-policy.html" target="_blank" rel="noreferrer" className="hover:text-[var(--app-text)]">
            Privacy
          </a>
        </div>
        </div>
        </div>

      </motion.section>
      </main>
      <LegalPolicyDialog kind={legalDialog} onClose={() => setLegalDialog(null)} />
    </div>
  );
}


