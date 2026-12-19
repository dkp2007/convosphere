/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BACKEND_URL?: string;
  readonly VITE_ANDROID_APP_URL?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_SUPABASE_FUNCTIONS_URL?: string;
  readonly VITE_SUPABASE_CAPTCHA_PROVIDER?: "hcaptcha" | "turnstile";
  readonly VITE_SUPABASE_CAPTCHA_SITE_KEY?: string;
  readonly VITE_SOCKET_IO_URL?: string;
  readonly VITE_GLITCHTIP_DSN?: string;
  readonly VITE_GLITCHTIP_SECURITY_ENDPOINT?: string;
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  readonly VITE_IOS_APP_URL?: string;
  readonly VITE_PETTINGZOO_AGENT_URL?: string;
  readonly VITE_SENTRY_TRACES_SAMPLE_RATE?: string;
  readonly VITE_APP_ENV?: string;
  readonly VITE_APP_RELEASE?: string;
  readonly VITE_APP_VERSION?: string;
  readonly VITE_YOUTUBE_API_KEY?: string;
  readonly VITE_TERABOX_UPLOAD_ENDPOINT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
