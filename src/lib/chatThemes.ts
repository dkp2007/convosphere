export type ChatThemeId =
  | "midnight-grid"
  | "sunset-blush"
  | "ocean-glow"
  | "forest-hush"
  | "violet-lounge"
  | "amber-rush"
  | "mono-mist"
  | "berry-pop"
  | "aurora-drift"
  | "carbon-wave";

export type ChatThemeOption = {
  id: ChatThemeId;
  label: string;
  description: string;
  backgroundImage: string;
  backgroundColor: string;
};

export const DEFAULT_CHAT_THEME_ID: ChatThemeId = "forest-hush";

export const CHAT_THEME_OPTIONS: ChatThemeOption[] = [
  {
    id: "forest-hush",
    label: "Default",
    description: "Matches your active light or dark theme cleanly.",
    backgroundColor: "var(--background)",
    backgroundImage: "none",
  },
  {
    id: "midnight-grid",
    label: "Subtle Grid",
    description: "Light architectural grid over your active theme.",
    backgroundColor: "var(--background)",
    backgroundImage:
      "linear-gradient(to right, color-mix(in srgb, var(--border) 45%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--border) 45%, transparent) 1px, transparent 1px)",
  },
  {
    id: "sunset-blush",
    label: "Warm Tint",
    description: "Soft accent wash blended with your theme background.",
    backgroundColor: "var(--background)",
    backgroundImage:
      "linear-gradient(160deg, color-mix(in srgb, var(--accent) 10%, var(--background)) 0%, var(--background) 100%)",
  },
  {
    id: "ocean-glow",
    label: "Primary Wash",
    description: "Gentle primary tint over clean theme surfaces.",
    backgroundColor: "var(--background)",
    backgroundImage:
      "linear-gradient(180deg, color-mix(in srgb, var(--primary) 8%, var(--background)) 0%, var(--background) 100%)",
  },
  {
    id: "violet-lounge",
    label: "Raised Calm",
    description: "Flat elevated backdrop using your raised surface token.",
    backgroundColor: "var(--raised)",
    backgroundImage: "none",
  },
  {
    id: "amber-rush",
    label: "Diagonal Lines",
    description: "Minimal diagonal stripe texture over your theme.",
    backgroundColor: "var(--background)",
    backgroundImage:
      "repeating-linear-gradient(135deg, color-mix(in srgb, var(--border) 32%, transparent) 0 1px, transparent 1px 18px)",
  },
  {
    id: "mono-mist",
    label: "Paper",
    description: "Crisp surface tone with zero texture.",
    backgroundColor: "var(--surface)",
    backgroundImage: "none",
  },
  {
    id: "berry-pop",
    label: "Soft Alert",
    description: "Subtle danger-tinted top band blended with background.",
    backgroundColor: "var(--background)",
    backgroundImage:
      "linear-gradient(180deg, color-mix(in srgb, var(--danger) 8%, var(--background)) 0%, var(--background) 60%)",
  },
  {
    id: "aurora-drift",
    label: "Two-Tone",
    description: "Balanced split gradient of primary and raised tokens.",
    backgroundColor: "var(--background)",
    backgroundImage:
      "linear-gradient(135deg, var(--raised) 0%, var(--background) 100%)",
  },
  {
    id: "carbon-wave",
    label: "Fine Bands",
    description: "Quiet horizontal rhythm using border hairlines.",
    backgroundColor: "var(--background)",
    backgroundImage:
      "repeating-linear-gradient(0deg, color-mix(in srgb, var(--border) 26%, transparent) 0 1px, transparent 1px 22px)",
  },
];

export function getChatTheme(themeId: string | null | undefined) {
  return (
    CHAT_THEME_OPTIONS.find((theme) => theme.id === themeId) ??
    CHAT_THEME_OPTIONS.find((theme) => theme.id === DEFAULT_CHAT_THEME_ID) ??
    CHAT_THEME_OPTIONS[0]
  );
}
