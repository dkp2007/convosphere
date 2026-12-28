import React, { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Sparkles, Wand2, X } from "lucide-react";
import { useThemeContext } from "../contexts/ThemeContext";
import { cn } from "../utils/cn";

type OverlayType = "none" | "glasses" | "hearts" | "frame";
type BodySegmentationModule = typeof import("@tensorflow-models/body-segmentation");
type TfCoreModule = typeof import("@tensorflow/tfjs-core");
type BodySegmenter = Awaited<ReturnType<BodySegmentationModule["createSegmenter"]>>;
type PeopleSegmentation = Awaited<ReturnType<BodySegmenter["segmentPeople"]>>;

type CameraWithEffectsProps = {
  onCapture: (file: File) => void | Promise<void>;
  onClose: () => void;
};

export default function CameraWithEffects({ onCapture, onClose }: CameraWithEffectsProps) {
  const { theme } = useThemeContext();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);
  const bodySegmentationRef = useRef<BodySegmentationModule | null>(null);
  const tfRef = useRef<TfCoreModule | null>(null);
  const segmenterRef = useRef<BodySegmenter | null>(null);
  const segmentationRef = useRef<PeopleSegmentation>([]);
  const segmentationInFlightRef = useRef(false);

  const [beautyLevel, setBeautyLevel] = useState(0.45);
  const [blurLevel, setBlurLevel] = useState(0.18);
  const [overlay, setOverlay] = useState<OverlayType>("glasses");
  const [error, setError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isSegmentationReady, setIsSegmentationReady] = useState(false);

  const filterString = useMemo(
    () =>
      `saturate(${1 + beautyLevel * 0.45}) contrast(${1 + beautyLevel * 0.12}) brightness(${1 + beautyLevel * 0.08})`,
    [beautyLevel]
  );

  const disposeSegmentationResults = () => {
    tfRef.current?.dispose(segmentationRef.current);
    segmentationRef.current = [];
  };

  useEffect(() => {
    let cancelled = false;

    const bootCamera = async () => {
      try {
        const [bodySegmentation, tf] = await Promise.all([
          import("@tensorflow-models/body-segmentation"),
          import("@tensorflow/tfjs-core"),
          import("@tensorflow/tfjs-backend-webgl"),
          import("@mediapipe/selfie_segmentation"),
        ]).then(([bodySegmentationModule, tfModule]) => [bodySegmentationModule, tfModule] as const);

        bodySegmentationRef.current = bodySegmentation;
        tfRef.current = tf;
        await tf.setBackend("webgl");
        await tf.ready();

        if (cancelled) {
          return;
        }

        const model = bodySegmentation.SupportedModels.MediaPipeSelfieSegmentation;
        segmenterRef.current = await bodySegmentation.createSegmenter(model, {
          runtime: "mediapipe",
          modelType: "general",
          solutionPath: "https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation",
        });
        if (!cancelled) {
          setIsSegmentationReady(true);
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1080 }, height: { ideal: 1920 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (captureError) {
        setError(captureError instanceof Error ? captureError.message : "Camera access failed");
      }
    };

    void bootCamera();

    return () => {
      cancelled = true;
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
      disposeSegmentationResults();
      segmentationInFlightRef.current = false;
      segmenterRef.current?.dispose();
      segmenterRef.current = null;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.srcObject = null;
      }
    };
  }, []);

  useEffect(() => {
    let disposed = false;

    const scheduleFrame = (drawOverlay: () => void) => {
      if (!disposed && document.visibilityState === "visible") {
        animationRef.current = requestAnimationFrame(drawOverlay);
      } else {
        animationRef.current = null;
      }
    };

    const drawOverlay = () => {
      if (disposed || document.visibilityState !== "visible") {
        animationRef.current = null;
        return;
      }
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) {
        scheduleFrame(drawOverlay);
        return;
      }

      const width = video.videoWidth || 720;
      const height = video.videoHeight || 1280;
      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext("2d");
      if (!context) {
        scheduleFrame(drawOverlay);
        return;
      }

      context.clearRect(0, 0, width, height);
      context.filter = filterString;

      const segmenter = segmenterRef.current;
      if (segmenter && !segmentationInFlightRef.current) {
        segmentationInFlightRef.current = true;
        void segmenter
          .segmentPeople(video, {
            multiSegmentation: false,
            segmentBodyParts: false,
          })
          .then((segmentation) => {
            if (disposed) {
              tfRef.current?.dispose(segmentation);
              return;
            }
            disposeSegmentationResults();
            segmentationRef.current = segmentation;
          })
          .finally(() => {
            if (!disposed) {
              segmentationInFlightRef.current = false;
            }
          });
      }

      if (blurLevel > 0 && segmentationRef.current.length > 0) {
        bodySegmentationRef.current?.drawBokehEffect(
          canvas,
          video,
          segmentationRef.current,
          Math.round(blurLevel * 18),
          Math.max(2, Math.round(beautyLevel * 8)),
          false
        );
        context.filter = "none";
      } else {
        context.drawImage(video, 0, 0, width, height);
        context.filter = "none";
      }

      if (overlay === "glasses") {
        const eyeY = height * 0.36;
        const lensWidth = width * 0.16;
        const lensHeight = height * 0.08;
        context.strokeStyle = "rgba(255,255,255,0.92)";
        context.lineWidth = 10;
        context.strokeRect(width * 0.22, eyeY, lensWidth, lensHeight);
        context.strokeRect(width * 0.62, eyeY, lensWidth, lensHeight);
        context.beginPath();
        context.moveTo(width * 0.38, eyeY + lensHeight * 0.45);
        context.lineTo(width * 0.62, eyeY + lensHeight * 0.45);
        context.stroke();
      }

      if (overlay === "hearts") {
        context.font = `${Math.round(width * 0.08)}px serif`;
        context.fillText("❤", width * 0.16, height * 0.18);
        context.fillText("❤", width * 0.74, height * 0.14);
        context.fillText("❤", width * 0.64, height * 0.24);
      }

      if (overlay === "frame") {
        context.strokeStyle = "rgba(10,160,255,0.85)";
        context.lineWidth = 18;
        context.strokeRect(28, 28, width - 56, height - 56);
      }

      scheduleFrame(drawOverlay);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") scheduleFrame(drawOverlay);
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    scheduleFrame(drawOverlay);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
      disposeSegmentationResults();
      segmentationInFlightRef.current = false;
    };
  }, [beautyLevel, blurLevel, filterString, overlay]);

  const handleCapture = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setIsCapturing(true);
    canvas.toBlob(async (blob) => {
      try {
        if (!blob) throw new Error("Could not capture image.");
        const file = new File([blob], `camera-message-${Date.now()}.jpg`, { type: "image/jpeg" });
        await onCapture(file);
        onClose();
      } catch (captureError) {
        setError(captureError instanceof Error ? captureError.message : "Capture failed");
      } finally {
        setIsCapturing(false);
      }
    }, "image/jpeg", 0.92);
  };

  return (
    <div className={cn("fixed inset-0 z-[80] flex items-center justify-center px-4", "bg-[var(--app-panel)]")}>
      <div className={cn("w-full max-w-5xl overflow-hidden rounded-[2rem] border", "border-app bg-[var(--app-panel)] shadow-[0_32px_90px_rgba(6,182,212,0.16)]")}>
        <div className={cn("flex items-center justify-between border-b px-5 py-4", "border-app")}>
          <div>
            <p className={cn("text-[11px] uppercase tracking-[0.22em]", "text-app-muted")}>Camera Effects</p>
            <h3 className={cn("mt-1 text-lg font-semibold", "text-app")}>Capture a camera message with live lenses</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera effects"
            className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full border", "border-app bg-panel-soft text-app")}
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className={cn("relative min-h-[28rem]", "bg-panel-soft")}>
            <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover opacity-0" playsInline muted />
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full object-cover" />
            {error ? (
              <div className={cn("absolute inset-0 flex items-center justify-center px-6 text-center text-sm", "text-app-muted")}>
                {error}
              </div>
            ) : null}
          </div>

          <div className="space-y-6 px-5 py-5">
            <div>
              <p className={cn("text-xs uppercase tracking-[0.18em]", "text-app-muted")}>Beauty filter</p>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={beautyLevel}
                onChange={(event) => setBeautyLevel(Number(event.target.value))}
                        className="mt-3 w-full accent-[var(--app-accent)]"
              />
            </div>

            <div>
              <p className={cn("text-xs uppercase tracking-[0.18em]", "text-app-muted")}>Background blur</p>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={blurLevel}
                onChange={(event) => setBlurLevel(Number(event.target.value))}
                className="mt-3 w-full accent-[var(--app-cyan)]"
              />
              <p className={cn("mt-2 text-xs", "text-app-muted")}>
                Portrait masking is powered by TensorFlow body segmentation with the MediaPipe Selfie Segmentation runtime.
              </p>
            </div>

            <div>
              <p className={cn("text-xs uppercase tracking-[0.18em]", "text-app-muted")}>AR overlays</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[
                  { id: "none", label: "Clean", icon: Camera },
                  { id: "glasses", label: "Glasses", icon: Sparkles },
                  { id: "hearts", label: "Hearts", icon: Sparkles },
                  { id: "frame", label: "Frame", icon: Wand2 },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setOverlay(item.id as OverlayType)}
                      className={cn(
                        "flex items-center gap-2 rounded-2xl border px-3 py-3 text-sm transition",
                        overlay === item.id
                          ? isLightTheme
                            ? "border-primary/40 bg-primary/15 text-[var(--app-cyan)]"
                            : "border-primary/40 bg-primary/15 text-[var(--app-text)]"
                          : isLightTheme
                            ? "border-app bg-panel-soft text-app"
                            : "border-border bg-[var(--app-panel)]/5 text-muted"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleCapture()}
              disabled={isCapturing || !!error || !isSegmentationReady}
              className={cn(
                "inline-flex w-full items-center justify-center gap-2 rounded-[1.2rem] px-4 py-3 text-sm font-semibold disabled:opacity-60",
                isLightTheme
                  ? "bg-[linear-gradient(180deg,#67e8f9,#06b6d4)] text-white shadow-[0_18px_40px_rgba(6,182,212,0.28)]"
                  : "bg-[linear-gradient(180deg,#61d8ff,#0aa0ff)] text-[#041218] shadow-[0_18px_40px_rgba(10,160,255,0.28)]"
              )}
            >
              <Camera className="h-4 w-4" />
              {isCapturing ? "Capturing..." : !isSegmentationReady ? "Loading portrait mask..." : "Capture photo"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
