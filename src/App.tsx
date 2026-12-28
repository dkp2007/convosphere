import React, { Suspense, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import AppErrorBoundary from "./components/AppErrorBoundary";
import BrandMark from "./components/BrandMark";
import LogoSpinner from "./components/LogoSpinner";
import SecurityTelemetryBridge from "./components/SecurityTelemetryBridge";
import { AuthProvider, useAuthContext } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { APP_MOTTO, APP_NAME } from "./lib/brand";

const AuthPage = React.lazy(() => import("./pages/AuthPage"));
const ChatPage = React.lazy(() => import("./pages/ChatPage"));
const MobileAppDownloadPage = React.lazy(() => import("./components/MobileAppDownloadPage"));
const WelcomeScreen = React.lazy(() => import("./components/WelcomeScreen"));
export type AuthStartMode = "login" | "signup";

const INTRO_SEEN_KEY = "cs_intro_seen";

function hasSeenIntro() {
  try {
    return window.localStorage.getItem(INTRO_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markIntroSeen() {
  try {
    window.localStorage.setItem(INTRO_SEEN_KEY, "1");
  } catch {
    // Intro persistence is best effort when browser storage is unavailable.
  }
}

function AppLoadingScreen() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background">
      <LogoSpinner className="h-16 w-16" />
    </div>
  );
}

function AppRoutes({ authStartMode }: { authStartMode: AuthStartMode }) {
  const { user, loading } = useAuthContext();
  const location = useLocation();

  if (loading && user) {
    return <AppLoadingScreen />;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={`${location.pathname}:${user ? "authed" : "guest"}`}
        className="page-transition-shell h-full w-full pointer-events-auto"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <Suspense fallback={<AppLoadingScreen />}>
          <Routes location={location}>
            <Route path="/" element={user ? <ChatPage /> : <AuthPage initialMode={authStartMode} />} />
            <Route
              path="/connections"
              element={user ? <ChatPage initialTab="settings" initialSettingsView="connections" /> : <AuthPage initialMode={authStartMode} />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
}

function AppShell() {
  const { user, loading } = useAuthContext();
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const [introVisible, setIntroVisible] = useState(() => !hasSeenIntro());
  const [authStartMode, setAuthStartMode] = useState<AuthStartMode>("login");
  const previousUserRef = useRef(user);
  const isAuthRoute = !user && ["/", "/connections"].includes(location.pathname);

  useEffect(() => {
    if (previousUserRef.current && !user && !hasSeenIntro()) {
      setIntroVisible(true);
      if (location.pathname !== "/") {
        navigate("/", { replace: true });
      }
    }
    previousUserRef.current = user;
  }, [location.pathname, navigate, user]);

  if (loading) {
    return <AppLoadingScreen />;
  }

  const showIntro = !user && introVisible;
  const transition = {
    duration: shouldReduceMotion ? 0 : 0.22,
    ease: [0.22, 1, 0.36, 1] as const,
  };

  const handleIntroChoice = (mode: AuthStartMode) => {
    markIntroSeen();
    setAuthStartMode(mode);
    setIntroVisible(false);
  };

  return (
    <div className="app-square-corners app-compact app-light-flat app-dvh relative block min-h-[100dvh] w-full overflow-x-hidden bg-background text-foreground">
      <SecurityTelemetryBridge />
      <AnimatePresence mode="wait" initial={false}>
        {showIntro ? (
          <Suspense key="intro" fallback={<AppLoadingScreen />}>
            <WelcomeScreen onChoice={handleIntroChoice} reducedMotion={Boolean(shouldReduceMotion)} />
          </Suspense>
        ) : (
          <motion.div
            key="app"
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: shouldReduceMotion ? 0 : -8 }}
            transition={transition}
            className="min-h-[100dvh]"
          >
            <AppRoutes authStartMode={authStartMode} />
          </motion.div>
        )}
      </AnimatePresence>

      {!user && !loading && !isAuthRoute && (
        <footer
          data-guest-footer
          className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface px-3 py-2 text-center text-[11px] text-muted"
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <div className="flex items-center gap-2 text-foreground">
              <BrandMark size="sm" className="h-5 w-5 rounded-full shadow-none" imageClassName="scale-[1.28]" />
              <span className="font-display text-xs">{APP_NAME}</span>
            </div>
            <span>{APP_MOTTO}</span>
            <a href="/privacy-policy.html" target="_blank" rel="noreferrer" className="transition-opacity hover:opacity-80">
              Privacy
            </a>
            <a href="/terms-of-service.html" target="_blank" rel="noreferrer" className="transition-opacity hover:opacity-80">
              Terms
            </a>
          </div>
        </footer>
      )}

      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3500,
          style: {
            background: "var(--surface)",
            color: "var(--text)",
            border: "1px solid var(--border)",
            borderRadius: "12px",
          },
        }}
      />
    </div>
  );
}

function useMobileWebViewport() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window === "undefined" ? false : window.matchMedia("(max-width: 767px)").matches
  );

  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  return isMobile;
}

function AppContent() {
  const isMobileWeb = useMobileWebViewport();

  if (isMobileWeb) {
    return (
      <Suspense fallback={<AppLoadingScreen />}>
        <MobileAppDownloadPage />
      </Suspense>
    );
  }

  return (
    <AuthProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppErrorBoundary>
        <AppContent />
      </AppErrorBoundary>
    </ThemeProvider>
  );
}
