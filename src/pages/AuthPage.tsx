import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "../lib/supabaseBackend";
import { motion } from "framer-motion";
import {
  AtSign,
  Eye,
  EyeOff,
  Fingerprint,
  Mail,
  Loader2,
  Moon,
  QrCode,
  SunMedium,
} from "lucide-react";
import QRCode from "qrcode";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { z } from "zod";
import { api } from "../lib/supabaseApi";
import BrandWordmark from "../components/BrandWordmark";
import LogoSpinner from "../components/LogoSpinner";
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

function GoogleLogo() {
  return (
    <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none">
      <path fill="#4285F4" d="M21.8 12.23c0-.72-.06-1.42-.2-2.09H12v3.96h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.51Z" />
      <path fill="#34A853" d="M12 22c2.76 0 5.07-.91 6.76-2.48l-3.3-2.56c-.92.62-2.1.98-3.46.98-2.66 0-4.92-1.8-5.73-4.22H2.86v2.64A10.2 10.2 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.27 13.72A6.14 6.14 0 0 1 5.95 12c0-.6.1-1.18.32-1.72V7.64H2.86A10.01 10.01 0 0 0 1.8 12c0 1.57.38 3.05 1.06 4.36l3.41-2.64Z" />
      <path fill="#EA4335" d="M12 6.06c1.5 0 2.84.52 3.9 1.54l2.92-2.92C17.06 3.02 14.76 2 12 2a10.2 10.2 0 0 0-9.14 5.64l3.41 2.64C7.08 7.86 9.34 6.06 12 6.06Z" />
    </svg>
  );
}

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

export default function AuthPage({ initialMode = "login" }: { initialMode?: "login" | "signup" }) {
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
  const [isLogin, setIsLogin] = useState(initialMode === "login");
  const [authMethod, setAuthMethod] = useState<"password" | "magic" | "qr">("password");
  const [formStartedAt, setFormStartedAt] = useState(Date.now());
  const [loading, setLoading] = useState(false);
  const [signupConsentAccepted, setSignupConsentAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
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

  useEffect(() => {
    if (!shouldShowQrLogin || !qrRequest?.payload) return;
    let cancelled = false;
    void QRCode.toDataURL(qrRequest.payload, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: "H",
      color: {
        dark: isLightTheme ? "#1e2730" : "#ffffff",
        light: isLightTheme ? "#00000000" : "#162336",
      },
    }).then((imageUrl) => {
      if (!cancelled) setQrImageUrl(imageUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [isLightTheme, qrRequest?.payload, shouldShowQrLogin]);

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
  }, [createQrLoginRequest, isLightTheme, shouldShowQrLogin]);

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
    if (!isLogin && !signupConsentAccepted) {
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
    if (!isLogin && !signupConsentAccepted) {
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

  const authTitle = isQrLoginMode ? "Scan to log in" : isLogin ? "Log in" : "Create account";

  if (pendingEnrollment) return <VerifiedEnrollmentPanel />;

  return (
    <div className="convo-auth-page fade-slide-enter relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-app px-4 py-5 text-app sm:px-6">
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
        className="relative z-10 flex w-full items-center justify-center"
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
            "mx-auto w-full max-w-[420px] rounded-2xl border border-[var(--app-border)] bg-[var(--app-panel-strong)] p-5 shadow-[var(--app-shadow)] backdrop-blur-xl sm:p-7",
            isLightTheme ? "shadow-[0_24px_60px_rgba(16,24,40,0.10)]" : "shadow-[0_28px_70px_rgba(0,0,0,0.36)]"
          )}
        >
        <div className="mb-7 flex items-center justify-between gap-3">
          <BrandWordmark className="w-44" imageClassName="max-h-9" />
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
        <div className="space-y-5 pt-0">
          <div>
            <h1 className="text-3xl font-semibold leading-tight text-[var(--app-text)]">{authTitle}</h1>
            <p className="mt-2 text-sm text-[var(--app-muted)]">Private conversations, in sync.</p>
            {isQrLoginMode ? (
              <p className="mt-3 text-sm leading-6 text-[var(--app-muted)]">
                Open ConvoSphere on a logged-in device, go to Linked devices and scan this code.
              </p>
            ) : null}
          </div>

            {isQrLoginMode ? (
            <div className={cn("mx-auto aspect-square h-[20rem] w-[20rem] max-w-full rounded-2xl p-3 flex items-center justify-center", isLightTheme ? "bg-white border border-[var(--app-border)] shadow-sm" : "bg-[#162336] border border-[var(--app-border)] shadow-lg")}>
              {qrImageUrl ? (
                <div className="relative h-full w-full flex items-center justify-center">
                  <img src={qrImageUrl} alt="ConvoSphere QR login code" className="block h-full w-full object-contain rounded-xl" />
                  <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl bg-white p-1.5 shadow-md">
                    <img src="/logo.svg" alt="" className="h-full w-full object-contain" />
                  </span>
                </div>
              ) : (
                <div className="flex aspect-square items-center justify-center text-slate-500">
                  {isCreatingQr ? (
                    <LogoSpinner className="h-12 w-12" label="Creating QR login code" />
                  ) : (
                    <QrCode aria-hidden="true" className="h-9 w-9" />
                  )}
                </div>
              )}
            </div>
            ) : (
        <form onSubmit={handleFormSubmit(handleSubmit)} className="w-full space-y-3" noValidate>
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
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] px-4 text-sm font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-panel-strong)] disabled:opacity-70"
              >
                {loading ? (
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-[var(--app-accent)]" />
                ) : (
                  <GoogleLogo />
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
              <label className="flex h-12 items-center gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] px-3 transition focus-within:border-[var(--app-accent)]">
                <span className="sr-only">Name</span>
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[var(--app-muted)]" />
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
            <label className="flex h-12 items-center gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] px-3 transition focus-within:border-[var(--app-accent)]">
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
            <label className="flex h-12 items-center gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] px-3 transition focus-within:border-[var(--app-accent)]">
              <span className="sr-only">Password</span>
              <Fingerprint aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--app-muted)]" />
              <input
                type={showPassword ? "text" : "password"}
                {...register("password")}
                placeholder="Password"
                disabled={loading}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "password-error" : undefined}
                className="w-full bg-transparent text-sm text-[var(--app-text)] outline-none placeholder:text-[var(--app-muted)]"
              />
              <button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? "Hide password" : "Show password"} className="shrink-0 text-[var(--app-muted)] transition hover:text-[var(--app-text)]">
                {showPassword ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
              </button>
            </label>
            {!isLogin ? <p className="mt-1.5 text-xs text-[var(--app-muted)]">At least 8 characters.</p> : null}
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
            <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-5 text-[var(--app-muted)]" aria-label="Legal acceptance">
                <input
                  type="checkbox"
                  checked={signupConsentAccepted}
                  onChange={(event) => setSignupConsentAccepted(event.target.checked)}
                  disabled={loading}
                  className="mt-0.5 h-4 w-4 accent-[var(--app-accent)]"
                />
                <span>I agree to the <button type="button" onClick={() => setLegalDialog("terms")} className="font-semibold text-[var(--app-accent)] underline underline-offset-2">Terms of Service</button> and <button type="button" onClick={() => setLegalDialog("privacy")} className="font-semibold text-[var(--app-accent)] underline underline-offset-2">Privacy Policy</button>.</span>
            </label>
          ) : null}

          <SupabaseCaptcha onToken={setCaptchaToken} theme={theme} />

          <button
            type="submit"
            disabled={loading}
            className="button-accent mt-1 flex h-12 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold text-white transition disabled:opacity-70 disabled:hover:scale-100"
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

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-[var(--app-muted)]">
          <button type="button" onClick={() => { setIsLogin(true); setAuthMethod(isQrLoginMode ? "password" : "qr"); setFormStartedAt(Date.now()); }} className="font-medium transition hover:text-[var(--app-text)]">{isQrLoginMode ? "Log in with email or phone" : "Use QR code"}</button>
          <span aria-hidden="true" className="text-[var(--app-border)]">·</span>
          <span>{isLogin ? "Don't have an account?" : "Already have an account?"} <button type="button" onClick={() => { setIsLogin((current) => !current); setAuthMethod("password"); setFormStartedAt(Date.now()); reset({ email: getValues("email"), displayName: "", password: "", companyWebsite: "" }); }} className="font-semibold text-[var(--app-accent)] hover:underline">{isLogin ? "Create account" : "Sign in"}</button></span>
        </div>
        </div>

      </motion.section>
      </main>
      <LegalPolicyDialog kind={legalDialog} onClose={() => setLegalDialog(null)} />
    </div>
  );
}


