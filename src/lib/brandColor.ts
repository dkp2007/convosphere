const DEFAULT_LIGHT_PRIMARY = "#163F35";
const DEFAULT_DARK_PRIMARY = "#5FC2A0";

export function applyBrandColor(_value?: string | null) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  // Clear any legacy inline overrides so the unified CSS theme tokens stay authoritative.
  root.style.removeProperty("--app-accent");
  root.style.removeProperty("--app-accent-rgb");
  root.style.removeProperty("--app-accent-soft");
  root.style.removeProperty("--app-accent-strong");
  root.style.removeProperty("--app-accent-deep");
  root.style.removeProperty("--app-glow-red");
  root.style.removeProperty("--selection-bg");
}

export function getDefaultBrandColor() {
  if (typeof document !== "undefined" && document.documentElement.dataset.theme === "dark") {
    return DEFAULT_DARK_PRIMARY;
  }
  return DEFAULT_LIGHT_PRIMARY;
}
