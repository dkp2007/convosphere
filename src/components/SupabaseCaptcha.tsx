import { useEffect, useId, useRef } from "react";

declare global {
  interface Window {
    hcaptcha?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback": () => void;
          "error-callback": () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
    };
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback": () => void;
          "error-callback": () => void;
          theme?: "light" | "dark" | "auto";
          size?: "normal" | "compact" | "flexible";
          appearance?: "always" | "execute" | "interaction-only";
        }
      ) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

type CaptchaProvider = "hcaptcha" | "turnstile";

const provider = import.meta.env.VITE_SUPABASE_CAPTCHA_PROVIDER as CaptchaProvider | undefined;
const siteKey = import.meta.env.VITE_SUPABASE_CAPTCHA_SITE_KEY;

function scriptUrl(nextProvider: CaptchaProvider) {
  return nextProvider === "turnstile"
    ? "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
    : "https://js.hcaptcha.com/1/api.js?render=explicit";
}

function loadCaptchaScript(nextProvider: CaptchaProvider) {
  const id = `supabase-${nextProvider}-captcha`;
  const existing = document.getElementById(id);
  if (existing) return;

  const script = document.createElement("script");
  script.id = id;
  script.src = scriptUrl(nextProvider);
  script.async = true;
  script.defer = true;
  document.head.appendChild(script);
}

export function SupabaseCaptcha({
  onToken,
  theme,
}: {
  onToken: (token: string) => void;
  theme: "light" | "dark";
}) {
  const id = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!provider || !siteKey || !containerRef.current) return;
    loadCaptchaScript(provider);

    let cancelled = false;
    const render = () => {
      if (cancelled || !containerRef.current || widgetIdRef.current) return;
      if (provider === "turnstile" && window.turnstile) {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme,
          size: "flexible",
          appearance: "interaction-only",
          callback: onToken,
          "expired-callback": () => onToken(""),
          "error-callback": () => onToken(""),
        });
        return;
      }
      if (provider === "hcaptcha" && window.hcaptcha) {
        widgetIdRef.current = window.hcaptcha.render(containerRef.current, {
          sitekey: siteKey,
          callback: onToken,
          "expired-callback": () => onToken(""),
          "error-callback": () => onToken(""),
        });
      }
    };

    const interval = window.setInterval(render, 200);
    render();

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [id, onToken, theme]);

  useEffect(() => {
    widgetIdRef.current = null;
  }, [theme]);

  if (!provider || !siteKey) {
    return null;
  }

  return (
    <div className="mt-1 flex w-full items-center justify-center overflow-hidden px-1 py-0">
      <div
        ref={containerRef}
        className="flex w-full min-w-0 items-center justify-center [&>iframe]:!mx-auto [&>iframe]:!max-w-full"
        data-supabase-captcha={provider}
      />
    </div>
  );
}

export function resetSupabaseCaptcha() {
  if (provider === "turnstile") {
    window.turnstile?.reset();
  }
  if (provider === "hcaptcha") {
    window.hcaptcha?.reset();
  }
}
