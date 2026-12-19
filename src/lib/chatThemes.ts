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

export const DEFAULT_CHAT_THEME_ID: ChatThemeId = "midnight-grid";

export const CHAT_THEME_OPTIONS: ChatThemeOption[] = [
  {
    id: "midnight-grid",
    label: "Midnight Grid",
    description: "Dark graphite glow with a soft grid shimmer.",
    backgroundColor: "#050505",
    backgroundImage:
      "radial-gradient(circle at top left, rgba(34,211,238,0.16), transparent 36%), radial-gradient(circle at bottom right, rgba(251,113,133,0.12), transparent 34%), linear-gradient(135deg, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(180deg, #050505 0%, #0f172a 100%)",
  },
  {
    id: "sunset-blush",
    label: "Sunset Blush",
    description: "Peach and crimson clouds with warm lounge energy.",
    backgroundColor: "#241016",
    backgroundImage:
      "radial-gradient(circle at top, rgba(255,154,118,0.34), transparent 30%), radial-gradient(circle at 80% 20%, rgba(229,9,20,0.28), transparent 30%), linear-gradient(180deg, #33131d 0%, #170b12 100%)",
  },
  {
    id: "ocean-glow",
    label: "Ocean Glow",
    description: "Cool aqua gradients with a glassy depth.",
    backgroundColor: "#07151b",
    backgroundImage:
      "radial-gradient(circle at top right, rgba(34,211,238,0.22), transparent 34%), radial-gradient(circle at bottom left, rgba(14,165,233,0.18), transparent 36%), linear-gradient(180deg, #07151b 0%, #0b2a36 100%)",
  },
  {
    id: "forest-hush",
    label: "Forest Hush",
    description: "Muted green canopy tones with soft shadowing.",
    backgroundColor: "#08130f",
    backgroundImage:
      "radial-gradient(circle at top left, rgba(74,222,128,0.18), transparent 32%), radial-gradient(circle at bottom right, rgba(16,185,129,0.18), transparent 38%), linear-gradient(180deg, #08130f 0%, #10221d 100%)",
  },
  {
    id: "violet-lounge",
    label: "Violet Lounge",
    description: "Neon plum haze with a cinematic wash.",
    backgroundColor: "#140d1f",
    backgroundImage:
      "radial-gradient(circle at 20% 20%, rgba(168,85,247,0.28), transparent 34%), radial-gradient(circle at 80% 15%, rgba(236,72,153,0.16), transparent 28%), linear-gradient(180deg, #140d1f 0%, #28113d 100%)",
  },
  {
    id: "amber-rush",
    label: "Amber Rush",
    description: "Golden hour tones with bright ember streaks.",
    backgroundColor: "#181107",
    backgroundImage:
      "radial-gradient(circle at top, rgba(251,191,36,0.2), transparent 30%), radial-gradient(circle at bottom left, rgba(249,115,22,0.16), transparent 34%), linear-gradient(180deg, #181107 0%, #2a1b0f 100%)",
  },
  {
    id: "mono-mist",
    label: "Mono Mist",
    description: "Soft grayscale haze with a calm textured finish.",
    backgroundColor: "#111315",
    backgroundImage:
      "radial-gradient(circle at top left, rgba(255,255,255,0.1), transparent 30%), radial-gradient(circle at bottom right, rgba(148,163,184,0.08), transparent 36%), linear-gradient(180deg, #111315 0%, #1f2937 100%)",
  },
  {
    id: "berry-pop",
    label: "Berry Pop",
    description: "Punchy magenta and raspberry with playful contrast.",
    backgroundColor: "#220a17",
    backgroundImage:
      "radial-gradient(circle at top left, rgba(244,63,94,0.24), transparent 30%), radial-gradient(circle at bottom right, rgba(217,70,239,0.16), transparent 34%), linear-gradient(180deg, #220a17 0%, #3b1027 100%)",
  },
  {
    id: "aurora-drift",
    label: "Aurora Drift",
    description: "A teal-to-lime northern glow across deep night.",
    backgroundColor: "#071511",
    backgroundImage:
      "radial-gradient(circle at 10% 10%, rgba(45,212,191,0.22), transparent 30%), radial-gradient(circle at 90% 10%, rgba(163,230,53,0.16), transparent 26%), linear-gradient(180deg, #071511 0%, #102032 100%)",
  },
  {
    id: "carbon-wave",
    label: "Carbon Wave",
    description: "Dark steel bands with subtle electric motion.",
    backgroundColor: "#050505",
    backgroundImage:
      "radial-gradient(circle at top right, rgba(34,211,238,0.12), transparent 24%), repeating-linear-gradient(145deg, rgba(255,255,255,0.04) 0 2px, transparent 2px 16px), linear-gradient(180deg, #050505 0%, #0f172a 100%)",
  },
];

export function getChatTheme(themeId: string | null | undefined) {
  return (
    CHAT_THEME_OPTIONS.find((theme) => theme.id === themeId) ??
    CHAT_THEME_OPTIONS.find((theme) => theme.id === DEFAULT_CHAT_THEME_ID) ??
    CHAT_THEME_OPTIONS[0]
  );
}
