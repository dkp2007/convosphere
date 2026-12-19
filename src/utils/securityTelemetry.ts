export type ClientSecurityContext = {
  userAgent?: string;
  timezoneOffset?: number;
  webdriver?: boolean;
  language?: string;
  screen?: string;
  honeypot?: string;
  interactionMs?: number;
};

function clampText(value: string | undefined, maxLength: number) {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}

export function getClientSecurityContext(
  interactionStartedAt?: number,
  honeypot?: string
): ClientSecurityContext {
  const hasNavigator = typeof navigator !== "undefined";
  const hasWindow = typeof window !== "undefined";
  const hasScreen = typeof screen !== "undefined";
  const interactionMs =
    typeof interactionStartedAt === "number" && Number.isFinite(interactionStartedAt)
      ? Math.max(0, Date.now() - interactionStartedAt)
      : undefined;

  return {
    userAgent: hasNavigator ? clampText(navigator.userAgent, 300) : undefined,
    timezoneOffset: new Date().getTimezoneOffset(),
    webdriver: hasNavigator ? Boolean(navigator.webdriver) : undefined,
    language: hasNavigator ? clampText(navigator.language, 80) : undefined,
    screen:
      hasWindow && hasScreen
        ? `${screen.width}x${screen.height}@${window.devicePixelRatio || 1}`
        : undefined,
    honeypot: clampText(honeypot, 120),
    interactionMs,
  };
}
