import { useEffect, useRef, useState } from "react";
import type WaveSurfer from "wavesurfer.js";
import { Pause, Play } from "lucide-react";
import { cn } from "../utils/cn";

function formatDuration(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

type AudioWaveformPlayerProps = {
  audioUrl: string;
  waveform?: number[] | null;
  accentClassName?: string;
  className?: string;
};

export default function AudioWaveformPlayer({
  audioUrl,
  waveform,
  accentClassName,
  className,
}: AudioWaveformPlayerProps) {
  const waveformRef = useRef<HTMLDivElement | null>(null);
  const waveSurferRef = useRef<WaveSurfer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const container = waveformRef.current;
    if (!container) {
      return;
    }

    let disposed = false;

    const bootWaveSurfer = async () => {
      const { default: WaveSurfer } = await import("wavesurfer.js");
      if (disposed) {
        return;
      }

      const waveSurfer = WaveSurfer.create({
        container,
        url: audioUrl,
        height: 40,
        waveColor: "rgba(107,114,128,0.28)",
        progressColor: "#06b6d4",
        cursorWidth: 0,
        barWidth: 3,
        barGap: 2,
        barRadius: 999,
        normalize: true,
        dragToSeek: true,
        peaks: waveform ? [waveform] : undefined,
        duration: waveform ? undefined : undefined,
      });

      waveSurfer.on("ready", () => {
        setDuration(waveSurfer.getDuration());
      });
      waveSurfer.on("timeupdate", (time) => {
        setCurrentTime(time);
      });
      waveSurfer.on("play", () => setIsPlaying(true));
      waveSurfer.on("pause", () => setIsPlaying(false));
      waveSurfer.on("finish", () => {
        setIsPlaying(false);
        setCurrentTime(0);
      });

      waveSurferRef.current = waveSurfer;
    };

    void bootWaveSurfer();

    return () => {
      disposed = true;
      waveSurferRef.current?.destroy();
      waveSurferRef.current = null;
    };
  }, [audioUrl, waveform]);

  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <button
        type="button"
        onClick={() => {
          waveSurferRef.current?.playPause();
        }}
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--app-text)]",
          accentClassName ?? ("bg-[var(--app-cyan)] shadow-[0_12px_28px_rgba(6,182,212,0.18)]")
        )}
      >
        {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>

      <div className="min-w-0 flex-1">
        <div ref={waveformRef} className="h-10 w-full overflow-hidden" />
        <div className={cn("mt-2 flex items-center justify-between text-[11px] uppercase tracking-[0.18em]", "text-app-muted")}>
          <span>{formatDuration(currentTime)}</span>
          <span>{formatDuration(duration)}</span>
        </div>
      </div>
    </div>
  );
}
