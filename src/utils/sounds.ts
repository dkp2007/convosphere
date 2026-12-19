import { Howl, Howler } from "howler";
import type {
  BuiltInNotificationToneId,
  BuiltInRingtoneId,
  SoundPreferences,
} from "./soundPreferences";
import { resumeAppAudio } from "./audioEngine";

type OscillatorType = "sine" | "square" | "triangle" | "sawtooth";

type SynthTone = {
  frequency: number;
  duration: number;
  gain: number;
  type?: OscillatorType;
};

type SynthPattern = {
  tones: Array<SynthTone & { start?: number }>;
  reverb?: number;
  spacing?: number;
  tailSeconds?: number;
};

const DEFAULT_WAVE_TYPE: OscillatorType = "sine";
const SAMPLE_RATE = 44_100;
const ONE_SHOT_RING_PREVIEW_MS = 8_500;

function oscillatorSample(type: OscillatorType, phase: number) {
  const normalized = phase / (2 * Math.PI);

  switch (type) {
    case "square":
      return Math.sign(Math.sin(phase)) || 1;
    case "triangle":
      return 2 * Math.abs(2 * (normalized - Math.floor(normalized + 0.5))) - 1;
    case "sawtooth":
      return 2 * (normalized - Math.floor(normalized + 0.5));
    case "sine":
    default:
      return Math.sin(phase);
  }
}

function envelopeValue(time: number, duration: number) {
  const attack = Math.min(0.02, duration * 0.18);
  const decay = Math.max(0.04, duration * 0.26);
  const sustain = 0.56;
  const release = Math.max(0.12, duration * 0.72);
  const holdEnd = attack + decay + Math.max(0, duration - attack - decay);
  const releaseEnd = holdEnd + release;

  if (time < 0 || time > releaseEnd) {
    return 0;
  }
  if (time <= attack) {
    return time / Math.max(attack, 0.001);
  }
  if (time <= attack + decay) {
    const progress = (time - attack) / Math.max(decay, 0.001);
    return 1 - (1 - sustain) * progress;
  }
  if (time <= holdEnd) {
    return sustain;
  }
  const releaseProgress = (time - holdEnd) / Math.max(release, 0.001);
  return sustain * (1 - releaseProgress);
}

function getPatternDuration(pattern: SynthPattern) {
  const spacing = pattern.spacing ?? 0.72;
  let cursor = 0;
  let maxTime = 0;

  for (const tone of pattern.tones) {
    const toneStart = tone.start ?? cursor;
    const release = Math.max(0.12, tone.duration * 0.72);
    maxTime = Math.max(maxTime, toneStart + tone.duration + release);
    if (tone.start === undefined) {
      cursor += tone.duration * spacing;
    }
  }

  return maxTime + (pattern.tailSeconds ?? 0.7);
}

function applyShimmer(buffer: Float32Array, pattern: SynthPattern) {
  const wet = pattern.reverb ?? 0.1;
  if (wet <= 0) {
    return buffer;
  }

  const taps = [
    { delay: 0.09, gain: 0.22 * wet },
    { delay: 0.17, gain: 0.16 * wet },
    { delay: 0.31, gain: 0.1 * wet },
  ];

  const output = new Float32Array(buffer);

  for (const tap of taps) {
    const delaySamples = Math.round(tap.delay * SAMPLE_RATE);
    for (let index = delaySamples; index < output.length; index += 1) {
      output[index] += buffer[index - delaySamples] * tap.gain;
    }
  }

  return output;
}

function encodeWav(samples: Float32Array) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) {
      view.setUint8(offset + index, value.charCodeAt(index));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let index = 0; index < samples.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, samples[index]));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function renderPatternToDataUrl(pattern: SynthPattern) {
  const duration = getPatternDuration(pattern);
  const totalSamples = Math.max(1, Math.ceil(duration * SAMPLE_RATE));
  const samples = new Float32Array(totalSamples);
  const spacing = pattern.spacing ?? 0.72;
  let cursor = 0;

  for (const tone of pattern.tones) {
    const start = tone.start ?? cursor;
    const frequency = tone.frequency;
    const release = Math.max(0.12, tone.duration * 0.72);
    const end = start + tone.duration + release;
    const startSample = Math.max(0, Math.floor(start * SAMPLE_RATE));
    const endSample = Math.min(totalSamples, Math.ceil(end * SAMPLE_RATE));

    for (let sampleIndex = startSample; sampleIndex < endSample; sampleIndex += 1) {
      const localTime = sampleIndex / SAMPLE_RATE - start;
      const phase = 2 * Math.PI * frequency * localTime;
      const amp = envelopeValue(localTime, tone.duration);
      samples[sampleIndex] += oscillatorSample(tone.type ?? DEFAULT_WAVE_TYPE, phase) * amp * tone.gain;
    }

    if (tone.start === undefined) {
      cursor += tone.duration * spacing;
    }
  }

  const shimmered = applyShimmer(samples, pattern);
  let peak = 0;
  for (const sample of shimmered) {
    peak = Math.max(peak, Math.abs(sample));
  }
  const normalizer = peak > 0.92 ? 0.92 / peak : 1;
  if (normalizer !== 1) {
    for (let index = 0; index < shimmered.length; index += 1) {
      shimmered[index] *= normalizer;
    }
  }

  return encodeWav(shimmered);
}

function buildPatternHowl(pattern: SynthPattern, loop = false) {
  return new Howl({
    src: [renderPatternToDataUrl(pattern)],
    format: ["wav"],
    loop,
    preload: true,
    volume: SoundManager.getVolume(),
  });
}

function buildPatternSequence(
  motifs: Array<Array<{ interval: number; duration: number; gain: number; type?: OscillatorType }>>,
  root: number,
  repeats: number,
  cycleLength: number,
  cadenceGap = 0.6
): SynthPattern {
  const tones: SynthPattern["tones"] = [];
  let start = 0;

  for (let repeat = 0; repeat < repeats; repeat += 1) {
    const motif = motifs[repeat % motifs.length];
    for (const note of motif) {
      tones.push({
        start,
        frequency: root * note.interval,
        duration: note.duration,
        gain: note.gain,
        type: note.type,
      });
      start += note.duration * 0.85;
    }
    start += cadenceGap;
  }

  return {
    tones,
    spacing: 0.84,
    reverb: 0.18,
    tailSeconds: Math.max(1.2, cycleLength - start + 0.8),
  };
}

function notificationPattern(tone: BuiltInNotificationToneId | "custom"): SynthPattern {
  switch (tone) {
    case "droplet":
      return {
        tones: [
          { frequency: 520, duration: 0.05, gain: 0.03, type: "sine" },
          { frequency: 720, duration: 0.08, gain: 0.024, type: "triangle" },
        ],
        reverb: 0.11,
        spacing: 0.76,
      };
    case "pulse":
      return {
        tones: [
          { frequency: 660, duration: 0.045, gain: 0.034, type: "square" },
          { frequency: 880, duration: 0.05, gain: 0.028, type: "triangle" },
          { frequency: 1120, duration: 0.06, gain: 0.02, type: "sine" },
        ],
        reverb: 0.04,
        spacing: 0.62,
      };
    case "spark":
      return {
        tones: [
          { frequency: 920, duration: 0.04, gain: 0.028, type: "triangle" },
          { frequency: 1340, duration: 0.055, gain: 0.02, type: "sine" },
        ],
        reverb: 0.08,
        spacing: 0.7,
      };
    case "bloom":
      return {
        tones: [
          { frequency: 510, duration: 0.06, gain: 0.03, type: "triangle" },
          { frequency: 680, duration: 0.08, gain: 0.028, type: "triangle" },
          { frequency: 980, duration: 0.1, gain: 0.02, type: "sine" },
        ],
        reverb: 0.14,
        spacing: 0.72,
      };
    case "echo":
      return {
        tones: [
          { frequency: 460, duration: 0.055, gain: 0.03, type: "sine" },
          { frequency: 460, duration: 0.045, gain: 0.018, type: "triangle" },
          { frequency: 780, duration: 0.075, gain: 0.022, type: "sine" },
        ],
        reverb: 0.18,
        spacing: 0.9,
      };
    case "glimmer":
      return {
        tones: [
          { frequency: 740, duration: 0.045, gain: 0.026, type: "triangle" },
          { frequency: 1040, duration: 0.06, gain: 0.022, type: "sine" },
          { frequency: 1280, duration: 0.05, gain: 0.016, type: "sine" },
        ],
        reverb: 0.12,
        spacing: 0.64,
      };
    case "pearl":
      return {
        tones: [
          { frequency: 390, duration: 0.08, gain: 0.026, type: "sine" },
          { frequency: 590, duration: 0.085, gain: 0.022, type: "triangle" },
        ],
        reverb: 0.08,
        spacing: 0.78,
      };
    case "velvet":
      return {
        tones: [
          { frequency: 350, duration: 0.08, gain: 0.03, type: "triangle" },
          { frequency: 520, duration: 0.095, gain: 0.026, type: "triangle" },
          { frequency: 700, duration: 0.08, gain: 0.016, type: "sine" },
        ],
        reverb: 0.1,
        spacing: 0.76,
      };
    case "zenith":
      return {
        tones: [
          { frequency: 840, duration: 0.045, gain: 0.028, type: "square" },
          { frequency: 1120, duration: 0.055, gain: 0.022, type: "triangle" },
          { frequency: 1460, duration: 0.06, gain: 0.017, type: "sine" },
        ],
        reverb: 0.09,
        spacing: 0.62,
      };
    case "custom":
    case "aurora":
    default:
      return {
        tones: [
          { frequency: 430, duration: 0.09, gain: 0.045, type: "sine" },
          { frequency: 645, duration: 0.11, gain: 0.04, type: "triangle" },
          { frequency: 810, duration: 0.12, gain: 0.025, type: "sine" },
        ],
        reverb: 0.13,
        spacing: 0.74,
      };
  }
}

function ringtonePattern(tone: BuiltInRingtoneId | "custom"): SynthPattern {
  switch (tone) {
    case "neon":
      return buildPatternSequence(
        [
          [
            { interval: 1, duration: 0.32, gain: 0.05, type: "triangle" },
            { interval: 1.5, duration: 0.26, gain: 0.04, type: "sine" },
            { interval: 2, duration: 0.4, gain: 0.032, type: "triangle" },
          ],
          [
            { interval: 1.12, duration: 0.28, gain: 0.05, type: "triangle" },
            { interval: 1.68, duration: 0.24, gain: 0.038, type: "sine" },
            { interval: 2.24, duration: 0.36, gain: 0.03, type: "triangle" },
          ],
        ],
        440,
        8,
        13.2
      );
    case "orbit":
      return buildPatternSequence(
        [[
          { interval: 1, duration: 0.34, gain: 0.046, type: "triangle" },
          { interval: 1.33, duration: 0.3, gain: 0.042, type: "triangle" },
          { interval: 1.88, duration: 0.44, gain: 0.028, type: "sine" },
        ]],
        392,
        9,
        14.4,
        0.72
      );
    case "comet":
      return buildPatternSequence(
        [[
          { interval: 1, duration: 0.22, gain: 0.052, type: "square" },
          { interval: 1.5, duration: 0.24, gain: 0.046, type: "triangle" },
          { interval: 2, duration: 0.28, gain: 0.032, type: "sine" },
          { interval: 1.5, duration: 0.24, gain: 0.034, type: "triangle" },
        ]],
        498,
        10,
        12.8,
        0.52
      );
    case "harbor":
      return buildPatternSequence(
        [[
          { interval: 1, duration: 0.4, gain: 0.042, type: "triangle" },
          { interval: 1.5, duration: 0.34, gain: 0.04, type: "sine" },
          { interval: 2.05, duration: 0.3, gain: 0.026, type: "triangle" },
        ]],
        370,
        8,
        15.2,
        0.95
      );
    case "mirage":
      return buildPatternSequence(
        [[
          { interval: 1, duration: 0.28, gain: 0.04, type: "triangle" },
          { interval: 1.5, duration: 0.34, gain: 0.04, type: "triangle" },
          { interval: 2, duration: 0.24, gain: 0.024, type: "sine" },
          { interval: 2.5, duration: 0.3, gain: 0.018, type: "sine" },
        ]],
        408,
        9,
        14.8,
        0.82
      );
    case "radar":
      return buildPatternSequence(
        [[
          { interval: 1, duration: 0.17, gain: 0.042, type: "square" },
          { interval: 1, duration: 0.17, gain: 0.042, type: "square" },
          { interval: 1.53, duration: 0.26, gain: 0.03, type: "triangle" },
        ]],
        484,
        12,
        12.2,
        0.5
      );
    case "solstice":
      return buildPatternSequence(
        [[
          { interval: 1, duration: 0.3, gain: 0.042, type: "triangle" },
          { interval: 1.5, duration: 0.3, gain: 0.042, type: "triangle" },
          { interval: 2, duration: 0.36, gain: 0.03, type: "sine" },
          { interval: 2.25, duration: 0.2, gain: 0.018, type: "sine" },
        ]],
        430,
        9,
        15.6,
        0.76
      );
    case "starlight":
      return buildPatternSequence(
        [[
          { interval: 1, duration: 0.26, gain: 0.04, type: "sine" },
          { interval: 1.5, duration: 0.24, gain: 0.038, type: "triangle" },
          { interval: 2, duration: 0.28, gain: 0.024, type: "sine" },
          { interval: 3, duration: 0.2, gain: 0.014, type: "sine" },
        ]],
        524,
        10,
        13.8,
        0.6
      );
    case "velour":
      return buildPatternSequence(
        [[
          { interval: 1, duration: 0.36, gain: 0.044, type: "triangle" },
          { interval: 1.5, duration: 0.3, gain: 0.04, type: "triangle" },
          { interval: 2, duration: 0.26, gain: 0.024, type: "sine" },
        ]],
        360,
        9,
        16.2,
        0.88
      );
    case "custom":
    case "classic":
    default:
      return buildPatternSequence(
        [[
          { interval: 1, duration: 0.36, gain: 0.05, type: "triangle" },
          { interval: 1.5, duration: 0.28, gain: 0.046, type: "sine" },
          { interval: 2, duration: 0.22, gain: 0.028, type: "triangle" },
        ]],
        404,
        10,
        14.2,
        0.66
      );
  }
}

export class SoundManager {
  private static volume = 0.7;
  private static muted = false;
  private static enabled = true;
  private static interactionUnlockAdded = false;
  private static notificationTone: BuiltInNotificationToneId | "custom" = "aurora";
  private static ringtoneTone: BuiltInRingtoneId | "custom" = "classic";
  private static customNotificationHowl: Howl | null = null;
  private static customRingtoneHowl: Howl | null = null;
  private static callLoopHowl: Howl | null = null;
  private static stopTimers = new Set<number>();
  private static howlCache = new Map<string, Howl>();

  static init() {
    this.addInteractionUnlockListeners();
    Howler.autoUnlock = true;
    Howler.html5PoolSize = 8;
  }

  private static playHowl(howl: Howl, loop = false, stopAfterMs?: number) {
    if (this.muted || !this.enabled) {
      return null;
    }

    void this.resumeAudioContext()
      .then(() => {
        howl.loop(loop);
        howl.volume(this.volume);
        const id = howl.play();
        if (stopAfterMs) {
          const timer = window.setTimeout(() => {
            howl.stop(id);
            this.stopTimers.delete(timer);
          }, stopAfterMs);
          this.stopTimers.add(timer);
        }
      })
      .catch((error) => {
        console.warn("Failed to play app sound:", error);
      });

    return true;
  }

  private static playPattern(key: string, pattern: SynthPattern, options?: { loop?: boolean; stopAfterMs?: number }) {
    if (this.muted || !this.enabled) {
      return null;
    }

    const cacheKey = `${key}:${options?.loop ? "loop" : "once"}`;
    let howl = this.howlCache.get(cacheKey);
    if (!howl) {
      howl = buildPatternHowl(pattern, Boolean(options?.loop));
      this.howlCache.set(cacheKey, howl);
    }

    return this.playHowl(howl, Boolean(options?.loop), options?.stopAfterMs);
  }

  private static playCustomTone(type: "notification" | "ringtone", loop = false, stopAfterMs?: number) {
    if (this.muted || !this.enabled) {
      return false;
    }

    const howl = type === "notification" ? this.customNotificationHowl : this.customRingtoneHowl;
    const selectedTone = type === "notification" ? this.notificationTone : this.ringtoneTone;
    if (selectedTone !== "custom" || !howl) {
      return false;
    }

    this.playHowl(howl, loop, stopAfterMs);
    return true;
  }

  private static basicPatternPlayer(key: string, tones: SynthPattern["tones"], reverb?: number, spacing?: number) {
    return this.playPattern(key, { tones, reverb, spacing });
  }

  static playWelcome() {
    this.basicPatternPlayer(
      "welcome",
      [
        { frequency: 320, duration: 0.28, gain: 0.045, type: "triangle" },
        { frequency: 480, duration: 0.32, gain: 0.04, type: "triangle" },
        { frequency: 720, duration: 0.46, gain: 0.032, type: "sine" },
      ],
      0.24,
      0.8
    );
  }

  static playMessageSent() {
    this.basicPatternPlayer(
      "messageSent",
      [
        { frequency: 610, duration: 0.055, gain: 0.04, type: "triangle" },
        { frequency: 915, duration: 0.075, gain: 0.045, type: "triangle" },
        { frequency: 1220, duration: 0.09, gain: 0.035, type: "sine" },
      ],
      0.05,
      0.68
    );
  }

  static playMessageReceived() { this.playNotification(); }
  static playTyping() {
    this.basicPatternPlayer("typing", [
      { frequency: 420, duration: 0.025, gain: 0.02, type: "square" },
      { frequency: 470, duration: 0.025, gain: 0.016, type: "square" },
    ], 0.02, 0.5);
  }
  static playButtonClick() { this.basicPatternPlayer("buttonClick", [{ frequency: 700, duration: 0.045, gain: 0.032, type: "triangle" }], 0.03); }
  static playSwipe() {
    this.basicPatternPlayer("swipe", [
      { frequency: 290, duration: 0.08, gain: 0.02, type: "sawtooth" },
      { frequency: 390, duration: 0.06, gain: 0.014, type: "triangle" },
    ], 0.04, 0.7);
  }
  static playPop() {
    this.basicPatternPlayer("pop", [
      { frequency: 540, duration: 0.05, gain: 0.035, type: "square" },
      { frequency: 760, duration: 0.045, gain: 0.022, type: "triangle" },
    ], 0.03, 0.55);
  }
  static playWhoosh() {
    this.basicPatternPlayer("whoosh", [
      { frequency: 260, duration: 0.09, gain: 0.018, type: "sawtooth" },
      { frequency: 520, duration: 0.11, gain: 0.015, type: "triangle" },
    ], 0.08, 0.68);
  }
  static playScreenshot() {
    this.basicPatternPlayer("screenshot", [
      { frequency: 980, duration: 0.045, gain: 0.03, type: "triangle" },
      { frequency: 760, duration: 0.06, gain: 0.022, type: "sine" },
    ], 0.04, 0.62);
  }
  static playCallIncoming() { this.playCallIncomingLoopTone(this.ringtoneTone); }
  static playCallOutgoing() { this.playCallOutgoingTone(this.ringtoneTone); }
  static playCallOutgoingLoop() { this.playCallOutgoingLoopTone(this.ringtoneTone); }
  static playCallIncomingTone(tone: BuiltInRingtoneId | "custom") {
    this.stopAllCallSounds();
    if (tone === "custom" && this.playCustomTone("ringtone", true, ONE_SHOT_RING_PREVIEW_MS)) return;
    this.playPattern(`ringtone:${tone}:incoming`, ringtonePattern(tone), { stopAfterMs: ONE_SHOT_RING_PREVIEW_MS });
  }
  static playCallIncomingLoopTone(tone: BuiltInRingtoneId | "custom") {
    this.stopAllCallSounds();
    if (tone === "custom" && this.playCustomTone("ringtone", true)) {
      this.callLoopHowl = this.customRingtoneHowl;
      return;
    }
    const cacheKey = `ringtone:${tone}:loop`;
    let howl = this.howlCache.get(cacheKey);
    if (!howl) {
      howl = buildPatternHowl(ringtonePattern(tone), true);
      this.howlCache.set(cacheKey, howl);
    }
    this.callLoopHowl = howl;
    this.playHowl(howl, true);
  }
  static playCallOutgoingTone(tone: BuiltInRingtoneId | "custom") {
    if (tone === "custom" && this.playCustomTone("ringtone", false, ONE_SHOT_RING_PREVIEW_MS)) return;
    this.playPattern(`ringtone:${tone}:preview`, ringtonePattern(tone), { stopAfterMs: ONE_SHOT_RING_PREVIEW_MS });
  }
  static playCallOutgoingLoopTone(tone: BuiltInRingtoneId | "custom") { this.playCallIncomingLoopTone(tone); }
  static playCallConnected() { this.basicPatternPlayer("callConnected", [{ frequency: 540, duration: 0.07, gain: 0.04, type: "triangle" }, { frequency: 810, duration: 0.085, gain: 0.045, type: "triangle" }, { frequency: 1080, duration: 0.1, gain: 0.04, type: "sine" }], 0.12, 0.7); }
  static playCallDisconnected() { this.basicPatternPlayer("callDisconnected", [{ frequency: 420, duration: 0.08, gain: 0.035, type: "triangle" }, { frequency: 300, duration: 0.12, gain: 0.04, type: "sawtooth" }, { frequency: 210, duration: 0.14, gain: 0.03, type: "sawtooth" }], 0.07, 0.72); }
  static playCallBusy() { this.basicPatternPlayer("callBusy", [{ frequency: 380, duration: 0.1, gain: 0.035, type: "square" }, { frequency: 380, duration: 0.1, gain: 0.035, type: "square" }], 0.02, 1.1); }
  static stopAllCallSounds() { this.callLoopHowl?.stop(); this.customRingtoneHowl?.stop(); this.callLoopHowl = null; return null; }
  static playNotification() { this.playNotificationTone(this.notificationTone); }
  static playNotificationTone(tone: BuiltInNotificationToneId | "custom") {
    if (tone === "custom" && this.playCustomTone("notification")) return;
    this.playPattern(`notification:${tone}`, notificationPattern(tone));
  }
  static playError() { this.basicPatternPlayer("error", [{ frequency: 360, duration: 0.075, gain: 0.045, type: "square" }, { frequency: 270, duration: 0.11, gain: 0.05, type: "sawtooth" }, { frequency: 190, duration: 0.15, gain: 0.045, type: "sawtooth" }], 0.04, 0.72); }
  static playSuccess() { this.basicPatternPlayer("success", [{ frequency: 520, duration: 0.06, gain: 0.04, type: "triangle" }, { frequency: 780, duration: 0.075, gain: 0.045, type: "triangle" }, { frequency: 1040, duration: 0.12, gain: 0.04, type: "sine" }], 0.14, 0.72); }
  static playWarning() { this.basicPatternPlayer("warning", [{ frequency: 500, duration: 0.07, gain: 0.038, type: "square" }, { frequency: 430, duration: 0.08, gain: 0.038, type: "square" }], 0.03, 0.82); }
  static playDing() { this.basicPatternPlayer("ding", [{ frequency: 880, duration: 0.08, gain: 0.035, type: "sine" }, { frequency: 1180, duration: 0.1, gain: 0.022, type: "triangle" }], 0.09, 0.72); }
  static playChime() { this.playWelcome(); }
  static playUserJoin() { this.basicPatternPlayer("userJoin", [{ frequency: 500, duration: 0.06, gain: 0.032, type: "triangle" }, { frequency: 760, duration: 0.08, gain: 0.03, type: "triangle" }], 0.07, 0.72); }
  static playUserLeave() { this.basicPatternPlayer("userLeave", [{ frequency: 540, duration: 0.06, gain: 0.028, type: "triangle" }, { frequency: 320, duration: 0.085, gain: 0.03, type: "triangle" }], 0.06, 0.74); }
  static playEmojiReaction() { this.basicPatternPlayer("emojiReaction", [{ frequency: 860, duration: 0.05, gain: 0.03, type: "triangle" }, { frequency: 1180, duration: 0.07, gain: 0.022, type: "sine" }], 0.1, 0.68); }
  static playFriendRequestSent() { this.basicPatternPlayer("friendRequestSent", [{ frequency: 540, duration: 0.05, gain: 0.03, type: "triangle" }, { frequency: 810, duration: 0.07, gain: 0.03, type: "triangle" }, { frequency: 980, duration: 0.09, gain: 0.022, type: "sine" }], 0.1, 0.68); }
  static playFriendAccepted() { this.basicPatternPlayer("friendAccepted", [{ frequency: 460, duration: 0.06, gain: 0.03, type: "triangle" }, { frequency: 690, duration: 0.08, gain: 0.034, type: "triangle" }, { frequency: 920, duration: 0.11, gain: 0.028, type: "sine" }], 0.12, 0.72); }
  static playFriendDeclined() { this.basicPatternPlayer("friendDeclined", [{ frequency: 480, duration: 0.05, gain: 0.024, type: "square" }, { frequency: 340, duration: 0.08, gain: 0.026, type: "triangle" }], 0.03, 0.8); }
  static playFileUpload() { this.basicPatternPlayer("fileUpload", [{ frequency: 320, duration: 0.07, gain: 0.03, type: "triangle" }, { frequency: 680, duration: 0.11, gain: 0.03, type: "triangle" }], 0.07, 0.74); }
  static playGameStart() { this.basicPatternPlayer("gameStart", [{ frequency: 620, duration: 0.05, gain: 0.034, type: "square" }, { frequency: 760, duration: 0.06, gain: 0.03, type: "square" }, { frequency: 930, duration: 0.08, gain: 0.028, type: "triangle" }, { frequency: 1240, duration: 0.1, gain: 0.024, type: "sine" }], 0.08, 0.66); }
  static playModalOpen() { this.basicPatternPlayer("modalOpen", [{ frequency: 420, duration: 0.04, gain: 0.022, type: "triangle" }, { frequency: 690, duration: 0.055, gain: 0.02, type: "sine" }], 0.04, 0.76); }
  static playModalClose() { this.basicPatternPlayer("modalClose", [{ frequency: 690, duration: 0.045, gain: 0.02, type: "sine" }, { frequency: 420, duration: 0.05, gain: 0.018, type: "triangle" }], 0.03, 0.74); }
  static playToggleOn() { this.basicPatternPlayer("toggleOn", [{ frequency: 620, duration: 0.035, gain: 0.022, type: "triangle" }, { frequency: 930, duration: 0.05, gain: 0.02, type: "sine" }], 0.03, 0.7); }
  static playToggleOff() { this.basicPatternPlayer("toggleOff", [{ frequency: 620, duration: 0.03, gain: 0.018, type: "triangle" }, { frequency: 420, duration: 0.05, gain: 0.018, type: "triangle" }], 0.02, 0.72); }
  static playMediaLaunch() { this.basicPatternPlayer("mediaLaunch", [{ frequency: 520, duration: 0.05, gain: 0.028, type: "triangle" }, { frequency: 780, duration: 0.065, gain: 0.03, type: "triangle" }, { frequency: 1170, duration: 0.09, gain: 0.024, type: "sine" }], 0.1, 0.7); }
  static playFileDownload() { this.basicPatternPlayer("fileDownload", [{ frequency: 720, duration: 0.07, gain: 0.03, type: "triangle" }, { frequency: 360, duration: 0.11, gain: 0.03, type: "triangle" }], 0.07, 0.74); }
  static playUIClick() { this.playButtonClick(); }
  static playUIHover() { this.basicPatternPlayer("uiHover", [{ frequency: 760, duration: 0.025, gain: 0.014, type: "sine" }], 0.02); }
  static isSoundAvailable() { return true; }
  static getAvailableSounds() { return ["messageSent", "messageReceived", "typing", "buttonClick", "swipe", "pop", "whoosh", "screenshot", "callIncoming", "callOutgoing", "callConnected", "callDisconnected", "callBusy", "success", "error", "warning", "ding", "chime", "userJoin", "userLeave", "emojiReaction", "fileUpload", "fileDownload", "friendRequestSent", "friendAccepted", "friendDeclined", "gameStart", "modalOpen", "modalClose", "toggleOn", "toggleOff", "mediaLaunch"]; }
  static testSound(name: string) {
    const map: Record<string, () => void> = {
      messageSent: () => this.playMessageSent(), messageReceived: () => this.playMessageReceived(), typing: () => this.playTyping(), buttonClick: () => this.playButtonClick(), swipe: () => this.playSwipe(), pop: () => this.playPop(), whoosh: () => this.playWhoosh(), screenshot: () => this.playScreenshot(), callIncoming: () => this.playCallIncomingTone(this.ringtoneTone), callOutgoing: () => this.playCallOutgoingTone(this.ringtoneTone), callConnected: () => this.playCallConnected(), callDisconnected: () => this.playCallDisconnected(), callBusy: () => this.playCallBusy(), success: () => this.playSuccess(), error: () => this.playError(), warning: () => this.playWarning(), ding: () => this.playDing(), chime: () => this.playChime(), userJoin: () => this.playUserJoin(), userLeave: () => this.playUserLeave(), emojiReaction: () => this.playEmojiReaction(), fileUpload: () => this.playFileUpload(), fileDownload: () => this.playFileDownload(), friendRequestSent: () => this.playFriendRequestSent(), friendAccepted: () => this.playFriendAccepted(), friendDeclined: () => this.playFriendDeclined(), gameStart: () => this.playGameStart(), modalOpen: () => this.playModalOpen(), modalClose: () => this.playModalClose(), toggleOn: () => this.playToggleOn(), toggleOff: () => this.playToggleOff(), mediaLaunch: () => this.playMediaLaunch(),
    };
    map[name]?.();
  }
  static testAllSounds() { this.getAvailableSounds().forEach((name, index) => { window.setTimeout(() => this.testSound(name), index * 250); }); }
  static setVolume(volume: number) { this.volume = Math.max(0, Math.min(1, volume)); Howler.volume(this.volume); this.customNotificationHowl?.volume(this.volume); this.customRingtoneHowl?.volume(this.volume); }
  static getVolume() { return this.volume; }
  static mute() { this.muted = true; Howler.mute(true); this.customNotificationHowl?.stop(); this.customRingtoneHowl?.stop(); }
  static unmute() { this.muted = false; Howler.mute(false); Howler.volume(this.volume); }
  static toggleMute() { if (this.muted) { this.unmute(); } else { this.mute(); } return this.muted; }
  static isMuted() { return this.muted; }
  static stopAllSounds() { this.stopAllCallSounds(); this.customNotificationHowl?.stop(); this.customRingtoneHowl?.stop(); for (const timer of this.stopTimers) { window.clearTimeout(timer); } this.stopTimers.clear(); Howler.stop(); return null; }
  static async resumeAudioContext() { await resumeAppAudio(); }
  private static addInteractionUnlockListeners() {
    if (this.interactionUnlockAdded) return;
    const unlock = () => {
      void this.resumeAudioContext();
      document.removeEventListener("click", unlock);
      document.removeEventListener("touchstart", unlock);
      document.removeEventListener("keydown", unlock);
      document.removeEventListener("pointerdown", unlock);
    };
    document.addEventListener("click", unlock, { once: true, passive: true as AddEventListenerOptions["passive"] });
    document.addEventListener("touchstart", unlock, { once: true, passive: true as AddEventListenerOptions["passive"] });
    document.addEventListener("pointerdown", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });
    this.interactionUnlockAdded = true;
  }
  static setEnabled(enabled: boolean) { this.enabled = enabled; if (!enabled) this.stopAllSounds(); }
  static applyPreferences(preferences: SoundPreferences) {
    this.notificationTone = preferences.notificationTone;
    this.ringtoneTone = preferences.ringtoneTone;
    this.customNotificationHowl = preferences.customNotificationToneDataUrl ? new Howl({ src: [preferences.customNotificationToneDataUrl], loop: false, preload: true, html5: true, volume: this.volume }) : null;
    this.customRingtoneHowl = preferences.customRingtoneDataUrl ? new Howl({ src: [preferences.customRingtoneDataUrl], loop: true, preload: true, html5: true, volume: this.volume }) : null;
    this.setVolume(preferences.volume);
  }
  static getNotificationToneOptions() { return ["aurora", "droplet", "pulse", "spark", "bloom", "echo", "glimmer", "pearl", "velvet", "zenith", "custom"] as const; }
  static getRingtoneOptions() { return ["classic", "neon", "orbit", "comet", "harbor", "mirage", "radar", "solstice", "starlight", "velour", "custom"] as const; }
  static previewNotificationTone(tone: BuiltInNotificationToneId | "custom" = this.notificationTone) { this.playNotificationTone(tone); }
  static previewRingtoneTone(tone: BuiltInRingtoneId | "custom" = this.ringtoneTone) { this.stopAllCallSounds(); if (tone === "custom" && this.playCustomTone("ringtone", true, ONE_SHOT_RING_PREVIEW_MS)) return; this.playCallOutgoingTone(tone); }
}

SoundManager.init();
document.addEventListener("click", () => { void SoundManager.resumeAudioContext(); }, { once: true });
if (typeof window !== "undefined") { (window as Window & { SoundManager?: typeof SoundManager }).SoundManager = SoundManager; }
