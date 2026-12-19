import * as Sentry from "@sentry/react";

const sensitiveKeyPattern =
  /(authorization|cookie|credential|password|secret|session|token|refresh|access|idtoken|apikey|api_key|privatekey|private_key)/i;

const sensitiveTextPatterns: Array<[RegExp, string | ((match: string, key?: string) => string)]> = [
  [/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]"],
  [/\b(sessionToken|password|secret|refreshToken|accessToken|idToken|apiKey|token)=([^&\s]+)/gi, "$1=[redacted]"],
  [
    /"?(sessionToken|password|secret|refreshToken|accessToken|idToken|apiKey|token)"?\s*:\s*"[^"]+"/gi,
    (_match, key) => `"${key ?? "secret"}":"[redacted]"`,
  ],
];

function scrubText(value: string | undefined) {
  if (!value) return value;
  return sensitiveTextPatterns.reduce((current, [pattern, replacement]) => {
    return current.replace(pattern, replacement as never);
  }, value);
}

function getErrorText(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (isPlainRecord(error)) {
    const message = error.message ?? error.error ?? error.statusText;
    if (typeof message === "string") return message;
  }
  return "";
}

export function getUserFacingErrorMessage(error: unknown, fallback = "Something went wrong. Please try again.") {
  const rawMessage = scrubText(getErrorText(error)).trim();
  const normalized = rawMessage.toLowerCase();

  if (!rawMessage) return fallback;
  if (
    normalized.includes("failed to fetch") ||
    normalized.includes("networkerror") ||
    normalized.includes("network error") ||
    normalized.includes("load failed") ||
    normalized.includes("timeout")
  ) {
    return "Connection problem. Check your internet and try again.";
  }
  if (normalized.includes("invalid login credentials")) {
    return "The email or password is not correct.";
  }
  if (normalized.includes("email not confirmed") || normalized.includes("email link is invalid")) {
    return "Check your email for the latest sign-in link, then try again.";
  }
  if (normalized.includes("captcha")) {
    return "Captcha verification failed. Refresh the challenge and try again.";
  }
  if (normalized.includes("jwt") || normalized.includes("refresh token") || normalized.includes("session expired")) {
    return "Your session expired. Please sign in again.";
  }
  if (normalized.includes("qr login code expired") || normalized.includes("qr code expired")) {
    return "This QR code expired. Generate a new one and scan again.";
  }
  if (normalized.includes("qr login has not been approved")) {
    return "Waiting for your phone to approve this QR login.";
  }
  if (normalized.includes("invalid qr login")) {
    return "This QR code is no longer valid. Generate a new one.";
  }

  return rawMessage || fallback;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function scrubValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[truncated]";
  if (typeof value === "string") return scrubText(value);
  if (typeof value === "number" || typeof value === "boolean" || value === null || value === undefined) {
    return value;
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: scrubText(value.message),
      stack: scrubText(value.stack),
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => scrubValue(item, depth + 1));
  }
  if (!isPlainRecord(value)) {
    return "[object]";
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, nestedValue]) => [
      key,
      sensitiveKeyPattern.test(key) ? "[redacted]" : scrubValue(nestedValue, depth + 1),
    ])
  );
}

function scrubHeaders(headers: Record<string, unknown> | undefined) {
  if (!headers) return undefined;
  return Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [
      key,
      sensitiveKeyPattern.test(key) ? "[redacted]" : scrubValue(value),
    ])
  );
}

function parseSampleRate(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(1, Math.max(0, parsed));
}

function safeOrigin(value: string | undefined) {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function getTraceTargets() {
  const targets = new Set<string>();
  if (typeof window !== "undefined") {
    targets.add(window.location.origin);
  }
  const supabaseOrigin = safeOrigin(import.meta.env.VITE_SUPABASE_URL);
  const socketOrigin = safeOrigin(import.meta.env.VITE_SOCKET_IO_URL ?? import.meta.env.VITE_BACKEND_URL);
  if (supabaseOrigin) targets.add(supabaseOrigin);
  if (socketOrigin) targets.add(socketOrigin);
  return Array.from(targets);
}

function getReleaseName() {
  return import.meta.env.VITE_APP_RELEASE || import.meta.env.VITE_APP_VERSION || "convosphere@1.0.0";
}

function getEnvironmentName() {
  return import.meta.env.VITE_APP_ENV || (import.meta.env.PROD ? "production" : "development");
}

function scrubSentryEvent<T>(event: T) {
  const mutable = event as Record<string, any>;
  mutable["message"] = scrubText(mutable["message"]);
  mutable["request"] = mutable["request"]
    ? {
        ...mutable["request"],
        url: scrubText(mutable["request"].url),
        headers: scrubHeaders(mutable["request"].headers),
        cookies: mutable["request"].cookies ? "[redacted]" : undefined,
        data: scrubValue(mutable["request"].data),
        query_string: scrubText(mutable["request"].query_string),
      }
    : undefined;
  mutable["extra"] = scrubValue(mutable["extra"]) as Record<string, unknown> | undefined;
  mutable["contexts"] = scrubValue(mutable["contexts"]) as Record<string, unknown> | undefined;
  mutable["breadcrumbs"] = mutable["breadcrumbs"]?.map((breadcrumb: { message?: string; data?: Record<string, unknown> }) => ({
    ...breadcrumb,
    message: scrubText(breadcrumb.message),
    data: scrubValue(breadcrumb.data) as Record<string, unknown> | undefined,
  }));
  if (mutable["user"]) {
    mutable["user"] = {
      id: mutable["user"].id,
      email: mutable["user"].email,
      username: mutable["user"].username,
      ip_address: undefined,
    };
  }
  mutable["exception"]?.values?.forEach((value: { value?: string }) => {
    value.value = scrubText(value.value);
  });
  return event;
}

let errorMonitoringInitialized = false;

export function initErrorMonitoring() {
  if (errorMonitoringInitialized) return true;
  const glitchtipDsn = import.meta.env.VITE_GLITCHTIP_DSN?.trim();
  if (!glitchtipDsn) return false;

  try {
    Sentry.init({
      dsn: glitchtipDsn,
      release: getReleaseName(),
      environment: getEnvironmentName(),
      sendDefaultPii: false,
      tracesSampleRate: parseSampleRate(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE, 0.01),
      tracePropagationTargets: getTraceTargets(),
      integrations: (defaultIntegrations) =>
        defaultIntegrations.filter((integration) => integration.name !== "BrowserSession"),
      ignoreErrors: [
        "ResizeObserver loop limit exceeded",
        "ResizeObserver loop completed with undelivered notifications.",
        "NetworkError when attempting to fetch resource.",
        "Load failed",
      ],
      beforeSend: (event) => scrubSentryEvent(event),
      beforeBreadcrumb: (breadcrumb) => ({
        ...breadcrumb,
        message: scrubText(breadcrumb.message),
        data: scrubValue(breadcrumb.data) as Record<string, unknown> | undefined,
      }),
    });
    Sentry.setTag("app", "convosphere");
    Sentry.setTag("monitoring_provider", "glitchtip");
    Sentry.setContext("runtime", {
      surface: "web",
      release: getReleaseName(),
      environment: getEnvironmentName(),
    });
    errorMonitoringInitialized = true;
    return true;
  } catch (error) {
    console.warn("GlitchTip monitoring could not start", error);
    return false;
  }
}

export function isErrorMonitoringEnabled() {
  return errorMonitoringInitialized;
}

export function setErrorMonitoringUser(
  user: { id: string; email?: string; displayName?: string } | null
) {
  Sentry.setUser(
    user
      ? {
          id: user.id,
          email: user.email,
          username: user.displayName,
        }
      : null
  );
}

export function addErrorBreadcrumb(
  message: string,
  data?: Record<string, unknown>,
  level: "debug" | "info" | "warning" | "error" = "info"
) {
  Sentry.addBreadcrumb({
    category: "app",
    message: scrubText(message),
    level,
    data: scrubValue(data) as Record<string, unknown> | undefined,
  });
}

export function captureAppException(error: unknown, context?: Record<string, unknown>) {
  Sentry.withScope((scope) => {
    const source = typeof context?.source === "string" ? context.source : "app";
    scope.setTag("source", source);
    if (context) {
      scope.setExtra("details", scrubValue(context));
    }
    Sentry.captureException(error instanceof Error ? error : new Error(String(scrubValue(error) ?? "Unknown error")));
  });
}

export function captureAppMessage(
  message: string,
  level: "info" | "warning" | "error" = "info",
  context?: Record<string, unknown>
) {
  Sentry.withScope((scope) => {
    scope.setTag("source", typeof context?.source === "string" ? context.source : "app");
    if (context) {
      scope.setExtra("details", scrubValue(context));
    }
    Sentry.captureMessage(scrubText(message) ?? "App message", { level });
  });
}

export function captureSecurityPolicyViolation(event: SecurityPolicyViolationEvent) {
  Sentry.captureMessage("Security policy violation", {
    level: "warning",
    extra: {
      blockedURI: event.blockedURI,
      violatedDirective: event.violatedDirective,
      effectiveDirective: event.effectiveDirective,
      sourceFile: event.sourceFile,
      lineNumber: event.lineNumber,
    },
  });
}
