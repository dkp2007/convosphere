import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { AppTheme, ThemePreference } from "../lib/appTypes";

const STORAGE_KEY = "convosphere-theme";
const LIGHT_THEME_COLOR = "#FBFCF8";
const DARK_THEME_COLOR = "#101D19";

interface ThemeContextValue {
  /** Resolved active theme: "light" or "dark". */
  theme: AppTheme;
  /** User preference: "light", "dark", or "system". */
  themePreference: ThemePreference;
  /** Sets the theme preference ("light" | "dark" | "system"). */
  setTheme: (theme: ThemePreference) => void;
  /** Sets the theme preference ("light" | "dark" | "system"). */
  setThemePreference: (preference: ThemePreference) => void;
  /** Toggles between light and dark explicitly. */
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
  return "system";
}

function getSystemTheme(): AppTheme {
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyResolvedTheme(resolved: AppTheme, preference: ThemePreference) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.themePreference = preference;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", resolved === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR);
  }
}

export function useThemeContext() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useThemeContext must be used inside ThemeProvider");
  }
  return context;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(() => readStoredPreference());
  const [systemTheme, setSystemTheme] = useState<AppTheme>(() => getSystemTheme());

  const resolvedTheme: AppTheme = themePreference === "system" ? systemTheme : themePreference;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, themePreference);
    } catch {
      // Ignore storage errors in restricted iframe/browser modes.
    }
    applyResolvedTheme(resolvedTheme, themePreference);
  }, [resolvedTheme, themePreference]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? "dark" : "light");
    };
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  const setThemePreference = useCallback((nextPreference: ThemePreference) => {
    setThemePreferenceState(nextPreference);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemePreferenceState((current) => {
      const active = current === "system" ? getSystemTheme() : current;
      return active === "dark" ? "light" : "dark";
    });
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: resolvedTheme,
        themePreference,
        setTheme: setThemePreference,
        setThemePreference,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
