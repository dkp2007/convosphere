const DEFAULT_BRAND_COLOR = "#e50914";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function normalizeHex(value: string | null | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) return DEFAULT_BRAND_COLOR;

  const match = trimmed.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return DEFAULT_BRAND_COLOR;

  const raw = match[1];
  if (raw.length === 3) {
    return `#${raw
      .split("")
      .map((char) => `${char}${char}`)
      .join("")
      .toLowerCase()}`;
  }

  return `#${raw.toLowerCase()}`;
}

function hexToRgb(hex: string) {
  const normalized = normalizeHex(hex).slice(1);
  const value = Number.parseInt(normalized, 16);

  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b]
    .map((channel) => clamp(Math.round(channel), 0, 255).toString(16).padStart(2, "0"))
    .join("")}`;
}

function mixWithWhite(hex: string, amount: number) {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(
    r + (255 - r) * amount,
    g + (255 - g) * amount,
    b + (255 - b) * amount
  );
}

function mixWithBlack(hex: string, amount: number) {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(r * (1 - amount), g * (1 - amount), b * (1 - amount));
}

export function applyBrandColor(value: string | null | undefined) {
  const hex = normalizeHex(value);
  const { r, g, b } = hexToRgb(hex);
  const root = document.documentElement;
  const accentSoftAlpha = root.dataset.theme === "light" ? 0.1 : 0.2;
  const glowAlpha = root.dataset.theme === "light" ? 0.14 : 0.28;
  const selectionAlpha = root.dataset.theme === "light" ? 0.18 : 0.35;

  root.style.setProperty("--app-accent", hex);
  root.style.setProperty("--app-accent-rgb", `${r} ${g} ${b}`);
  root.style.setProperty("--app-accent-soft", `rgba(${r}, ${g}, ${b}, ${accentSoftAlpha})`);
  root.style.setProperty("--app-accent-strong", mixWithWhite(hex, 0.22));
  root.style.setProperty("--app-accent-deep", mixWithBlack(hex, 0.35));
  root.style.setProperty("--app-glow-red", `0 0 48px rgba(${r}, ${g}, ${b}, ${glowAlpha})`);
  root.style.setProperty("--selection-bg", `rgba(${r}, ${g}, ${b}, ${selectionAlpha})`);
}

export function getDefaultBrandColor() {
  return DEFAULT_BRAND_COLOR;
}
