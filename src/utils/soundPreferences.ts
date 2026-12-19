export type BuiltInNotificationToneId =
  | "aurora"
  | "droplet"
  | "pulse"
  | "spark"
  | "bloom"
  | "echo"
  | "glimmer"
  | "pearl"
  | "velvet"
  | "zenith";
export type BuiltInRingtoneId =
  | "classic"
  | "neon"
  | "orbit"
  | "comet"
  | "harbor"
  | "mirage"
  | "radar"
  | "solstice"
  | "starlight"
  | "velour";
export type SoundToneId = BuiltInNotificationToneId | BuiltInRingtoneId | "custom";

export type SoundPreferences = {
  volume: number;
  notificationTone: BuiltInNotificationToneId | "custom";
  ringtoneTone: BuiltInRingtoneId | "custom";
  customNotificationToneName: string | null;
  customNotificationToneDataUrl: string | null;
  customRingtoneName: string | null;
  customRingtoneDataUrl: string | null;
};

const SOUND_PREFERENCES_STORAGE_KEY = "convosphere-sound-preferences";

const DEFAULT_SOUND_PREFERENCES: SoundPreferences = {
  volume: 0.72,
  notificationTone: "aurora",
  ringtoneTone: "classic",
  customNotificationToneName: null,
  customNotificationToneDataUrl: null,
  customRingtoneName: null,
  customRingtoneDataUrl: null,
};

export const NOTIFICATION_TONE_OPTIONS: Array<{
  id: BuiltInNotificationToneId | "custom";
  label: string;
  description: string;
}> = [
  { id: "aurora", label: "Aurora", description: "Bright layered chime for new messages." },
  { id: "droplet", label: "Droplet", description: "Soft water-drop style notification." },
  { id: "pulse", label: "Pulse", description: "Tighter digital pulse for busy chats." },
  { id: "spark", label: "Spark", description: "Short crisp accent for subtle alerts." },
  { id: "bloom", label: "Bloom", description: "Warm sparkling rise with a gentle finish." },
  { id: "echo", label: "Echo", description: "Airy repeat for standout mentions." },
  { id: "glimmer", label: "Glimmer", description: "Polished glass ping with light shimmer." },
  { id: "pearl", label: "Pearl", description: "Rounded soft tap for calm threads." },
  { id: "velvet", label: "Velvet", description: "Deeper lounge-style alert with soft texture." },
  { id: "zenith", label: "Zenith", description: "Sharper premium hit for priority chats." },
  { id: "custom", label: "Custom", description: "Use your own uploaded notification clip." },
];

export const RINGTONE_OPTIONS: Array<{
  id: BuiltInRingtoneId | "custom";
  label: string;
  description: string;
}> = [
  { id: "classic", label: "Classic", description: "Balanced ringtone for calls." },
  { id: "neon", label: "Neon", description: "Modern synthetic call loop." },
  { id: "orbit", label: "Orbit", description: "Spacious looping ring with shimmer." },
  { id: "comet", label: "Comet", description: "Brighter urgent ring for missed attention." },
  { id: "harbor", label: "Harbor", description: "Measured analog ring with steady pacing." },
  { id: "mirage", label: "Mirage", description: "Dreamy layered loop with soft echoes." },
  { id: "radar", label: "Radar", description: "Focused pulse ring for quick pickup." },
  { id: "solstice", label: "Solstice", description: "Warm bright loop with cinematic lift." },
  { id: "starlight", label: "Starlight", description: "Glass-toned ring with airy highs." },
  { id: "velour", label: "Velour", description: "Rounded premium loop with low-end softness." },
  { id: "custom", label: "Custom", description: "Use your own uploaded ringtone." },
];

export function getDefaultSoundPreferences() {
  return DEFAULT_SOUND_PREFERENCES;
}

export function getSoundPreferences() {
  if (typeof window === "undefined") {
    return DEFAULT_SOUND_PREFERENCES;
  }

  const raw = window.localStorage.getItem(SOUND_PREFERENCES_STORAGE_KEY);
  if (!raw) {
    return DEFAULT_SOUND_PREFERENCES;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<SoundPreferences>;
    return {
      ...DEFAULT_SOUND_PREFERENCES,
      ...parsed,
      volume:
        typeof parsed.volume === "number"
          ? Math.min(1, Math.max(0, parsed.volume))
          : DEFAULT_SOUND_PREFERENCES.volume,
    };
  } catch {
    window.localStorage.removeItem(SOUND_PREFERENCES_STORAGE_KEY);
    return DEFAULT_SOUND_PREFERENCES;
  }
}

export function setSoundPreferences(preferences: SoundPreferences) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(SOUND_PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
}
