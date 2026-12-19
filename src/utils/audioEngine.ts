import { Howler } from "howler";

type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

export type VoiceEffectOptions = {
  lowpassHz?: number;
  highpassHz?: number;
  gain?: number;
};

export function getAppAudioContext() {
  if (typeof window === "undefined") {
    return null;
  }

  const AudioContextCtor = window.AudioContext || (window as WebkitWindow).webkitAudioContext;
  if (!AudioContextCtor) {
    return null;
  }

  if (Howler.ctx) {
    return Howler.ctx as AudioContext;
  }

  return new AudioContextCtor();
}

export async function resumeAppAudio() {
  const Tone = await import("tone");
  await Tone.start();
  const context = getAppAudioContext();
  if (context?.state === "suspended") {
    await context.resume();
  }
}

export async function decodeAudioBlob(blob: Blob) {
  const context = getAppAudioContext();
  if (!context) {
    return null;
  }

  const arrayBuffer = await blob.arrayBuffer();
  return await context.decodeAudioData(arrayBuffer.slice(0));
}

export async function buildWaveformPeaks(blob: Blob, bucketCount = 48) {
  const audioBuffer = await decodeAudioBlob(blob);
  if (!audioBuffer) {
    return null;
  }

  const channelData = audioBuffer.getChannelData(0);
  const step = Math.max(1, Math.floor(channelData.length / bucketCount));
  const values: number[] = [];

  for (let index = 0; index < bucketCount; index += 1) {
    const start = index * step;
    const end = Math.min(channelData.length, start + step);
    let total = 0;
    for (let cursor = start; cursor < end; cursor += 1) {
      total += Math.abs(channelData[cursor]);
    }
    const average = end > start ? total / (end - start) : 0;
    values.push(Math.min(1, Math.max(0.12, average * 2.4)));
  }

  return values;
}

export function createVoiceEffectsChain(stream: MediaStream, options: VoiceEffectOptions = {}) {
  const context = getAppAudioContext();
  if (!context) {
    return null;
  }

  const source = context.createMediaStreamSource(stream);
  const input = context.createGain();
  const output = context.createGain();
  const lowpass = context.createBiquadFilter();
  const highpass = context.createBiquadFilter();

  lowpass.type = "lowpass";
  lowpass.frequency.value = options.lowpassHz ?? 10_000;

  highpass.type = "highpass";
  highpass.frequency.value = options.highpassHz ?? 120;

  output.gain.value = options.gain ?? 1;

  source.connect(input);
  input.connect(highpass);
  highpass.connect(lowpass);
  lowpass.connect(output);

  return {
    context,
    input,
    output,
    source,
    highpass,
    lowpass,
    disconnect() {
      source.disconnect();
      input.disconnect();
      highpass.disconnect();
      lowpass.disconnect();
      output.disconnect();
    },
  };
}
