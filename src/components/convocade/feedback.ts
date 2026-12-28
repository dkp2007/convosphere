import { useCallback, useEffect, useState } from "react";
import { SoundManager } from "../../utils/sounds";

const SOUND_KEY = "convosphere-convocade-sound";
const VIBRATION_KEY = "convosphere-convocade-vibration";

function readBool(key: string, fallback = true): boolean {
  if (typeof window === "undefined") return fallback;
  try {
    const val = window.localStorage.getItem(key);
    if (val === "0" || val === "false") return false;
    if (val === "1" || val === "true") return true;
  } catch {
    // Ignore storage failures
  }
  return fallback;
}

function writeBool(key: string, value: boolean) {
  try {
    window.localStorage.setItem(key, value ? "1" : "0");
  } catch {
    // Ignore storage failures
  }
}

export function triggerHaptic(pattern: number | number[], enabled: boolean) {
  if (!enabled || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore browsers that block vibration
  }
}

export function useGameFeedback() {
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => readBool(SOUND_KEY, true));
  const [vibrationEnabled, setVibrationEnabledState] = useState<boolean>(() => readBool(VIBRATION_KEY, true));

  useEffect(() => {
    writeBool(SOUND_KEY, soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    writeBool(VIBRATION_KEY, vibrationEnabled);
  }, [vibrationEnabled]);

  const toggleSound = useCallback(() => {
    setSoundEnabledState((current) => !current);
  }, []);

  const toggleVibration = useCallback(() => {
    setVibrationEnabledState((current) => {
      const next = !current;
      if (next) triggerHaptic(18, true);
      return next;
    });
  }, []);

  const playTap = useCallback(() => {
    if (soundEnabled) SoundManager.playUIClick();
    triggerHaptic(10, vibrationEnabled);
  }, [soundEnabled, vibrationEnabled]);

  const playMove = useCallback(() => {
    if (soundEnabled) SoundManager.playPop();
    triggerHaptic(14, vibrationEnabled);
  }, [soundEnabled, vibrationEnabled]);

  const playCapture = useCallback(() => {
    if (soundEnabled) SoundManager.playSwipe();
    triggerHaptic([18, 24, 18], vibrationEnabled);
  }, [soundEnabled, vibrationEnabled]);

  const playInvalid = useCallback(() => {
    if (soundEnabled) SoundManager.playWarning();
    triggerHaptic([28, 30, 28], vibrationEnabled);
  }, [soundEnabled, vibrationEnabled]);

  const playWin = useCallback(() => {
    if (soundEnabled) SoundManager.playSuccess();
    triggerHaptic([24, 40, 24, 40, 50], vibrationEnabled);
  }, [soundEnabled, vibrationEnabled]);

  const playLoss = useCallback(() => {
    if (soundEnabled) SoundManager.playError();
    triggerHaptic([60, 40, 60], vibrationEnabled);
  }, [soundEnabled, vibrationEnabled]);

  return {
    soundEnabled,
    vibrationEnabled,
    toggleSound,
    toggleVibration,
    playTap,
    playMove,
    playCapture,
    playInvalid,
    playWin,
    playLoss,
  };
}

export type GameFeedback = ReturnType<typeof useGameFeedback>;
