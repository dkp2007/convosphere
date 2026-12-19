import type {
  ChangeEvent,
  ComponentType,
  Dispatch,
  FormEvent,
  RefObject,
  SetStateAction,
} from "react";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "../../lib/supabaseBackend";
import toast from "react-hot-toast";
import { formatDistanceToNowStrict } from "date-fns";
import jsQR from "jsqr";
import { ArrowLeft, Ban, Camera, Check, ExternalLink, Flag, Loader2, LogOut, Moon, Palette, QrCode, ShieldCheck, SunMedium, Wand2, X, Youtube } from "lucide-react";
import Avatar from "../../components/Avatar";
import BrandMark from "../../components/BrandMark";
import ConnectionsTab from "../../components/ConnectionsTab";
import ModerationOpsPanel from "../../components/moderation/ModerationOpsPanel";
import SecurityOpsPanel from "../../components/security/SecurityOpsPanel";
import { api } from "../../lib/supabaseApi";
import type { Id } from "../../lib/supabaseTypes";
import type {
  AppTheme,
  BlockedUserRecord,
  ChatSummary,
  DeviceKeyRecord,
  KeyChangeEventRecord,
  MediaUsageRecord,
  MessageType,
  ModerationAppealRecord,
  StoryRecord,
  UserProfile,
  UserSettings,
} from "../../lib/appTypes";
import { getDefaultBrandColor } from "../../lib/brandColor";
import { formatKeyFingerprint } from "../../utils/crypto";
import { cn } from "../../utils/cn";
import {
  NOTIFICATION_TONE_OPTIONS,
  RINGTONE_OPTIONS,
  type SoundPreferences,
} from "../../utils/soundPreferences";
import { SoundManager } from "../../utils/sounds";
import { getDisplayName } from "../../utils/users";
import type { ProfileDraft, SettingsView, YouTubeLibraryItem } from "./chatTypes";

type MaybePromise<T = void> = T | Promise<T>;

type SettingsMenuItem = {
  id: Exclude<SettingsView, "main">;
  icon: ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
};

type SettingsTabProps = {
  settingsView: SettingsView;
  settingsTitle: string;
  settingsMenuItems: SettingsMenuItem[];
  user: UserProfile;
  sessionToken: string;
  theme: AppTheme;
  profileDraft: ProfileDraft;
  currentSettings: UserSettings;
  mediaUsage: MediaUsageRecord;
  pendingMediaUploads: number;
  soundPreferences: SoundPreferences;
  filteredChats: ChatSummary[];
  statusStories: StoryRecord[];
  friends: UserProfile[];
  blockedUsers: BlockedUserRecord[];
  youtubeLibrary: YouTubeLibraryItem[];
  starredMessages: Array<{
    id: string;
    messageId: string;
    chatId: string;
    content: string;
    messageType: MessageType;
    createdAt: number;
    starredAt: number;
    senderName: string;
    chatTitle: string;
  }>;
  encryptionReady: boolean;
  isUploadingAvatar: boolean;
  avatarFileName: string;
  isEnhancingBio: boolean;
  chatCacheEnabled: boolean;
  isBackingUpChats: boolean;
  backupPassphrase: string;
  lastChatBackupAt: number | null;
  currentDeviceId: string;
  currentDeviceName: string;
  currentPublicKeyFingerprint: string;
  deviceKeys: DeviceKeyRecord[];
  keyChangeEvents: KeyChangeEventRecord[];
  moderationAccess: { isModerator: boolean; role: string; moderationStatus: string; restrictedUntil: number | null };
  avatarInputRef: RefObject<HTMLInputElement | null>;
  notificationToneInputRef: RefObject<HTMLInputElement | null>;
  ringtoneInputRef: RefObject<HTMLInputElement | null>;
  settingsInsetCardClass: string;
  settingsSoftButtonClass: string;
  settingsSoftChipClass: string;
  setSettingsView: (view: SettingsView) => void;
  setProfileDraft: Dispatch<SetStateAction<ProfileDraft>>;
  setBackupPassphrase: (value: string) => void;
  toggleTheme: () => void;
  signOut: () => MaybePromise;
  deleteAccount: () => MaybePromise;
  handleAvatarUpload: (file: File) => MaybePromise;
  handleEnhanceBio: () => MaybePromise;
  handleProfileSave: (event: FormEvent) => MaybePromise;
  handleSettingsToggle: (key: keyof UserSettings) => MaybePromise;
  handleCustomToneUpload: (event: ChangeEvent<HTMLInputElement>, type: "notification" | "ringtone") => MaybePromise;
  updateSoundPreferences: (updater: (current: SoundPreferences) => SoundPreferences) => void;
  handleChatBackupToggle: () => void;
  handleBackupChatsToDrive: () => MaybePromise;
  handleVerifyCurrentDevice: () => MaybePromise;
  handleRevokeDeviceKey: (deviceId: string) => MaybePromise;
  handleRemoveFriend: (friendId: string) => MaybePromise;
  handleUnblockUser: (blockedUserId: string) => MaybePromise;
  handleReportUser: (friend: UserProfile) => void;
  handleOpenChat: (chatId: string) => void;
};

function formatBytes(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const exponent = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  const amount = value / 1024 ** exponent;
  return `${amount >= 10 || exponent === 0 ? amount.toFixed(0) : amount.toFixed(1)} ${units[exponent]}`;
}

type QrLoginPayload = {
  requestId: Id<"qrLoginRequests">;
  secret: string;
};

type BarcodeDetectorResult = { rawValue?: string };
type BarcodeDetectorInstance = {
  detect: (source: HTMLVideoElement) => Promise<BarcodeDetectorResult[]>;
};
type BarcodeDetectorConstructor = new (options: { formats: string[] }) => BarcodeDetectorInstance;

function parseQrLoginPayload(rawValue: string): QrLoginPayload | null {
  const trimmed = rawValue.trim();
  try {
    const parsed = JSON.parse(trimmed) as {
      type?: string;
      requestId?: string;
      secret?: string;
    };
    if (
      parsed.type === "convosphere.linkDevice" &&
      parsed.requestId &&
      parsed.secret
    ) {
      return {
        requestId: parsed.requestId as Id<"qrLoginRequests">,
        secret: parsed.secret,
      };
    }
  } catch {
    try {
      const url = new URL(trimmed);
      const token = url.searchParams.get("qrLogin");
      const [requestId, secret] = token?.split(".") ?? [];
      if (requestId && secret) {
        return {
          requestId: requestId as Id<"qrLoginRequests">,
          secret,
        };
      }
    } catch {
      const [requestId, secret] = trimmed.split(".");
      if (requestId && secret) {
        return {
          requestId: requestId as Id<"qrLoginRequests">,
          secret,
        };
      }
    }
  }

  return null;
}

function LinkedDeviceQrScanner({
  sessionToken,
  currentDeviceId,
  currentDeviceName,
  settingsInsetCardClass,
}: {
  sessionToken: string;
  currentDeviceId: string;
  currentDeviceName: string;
  settingsInsetCardClass: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);
  const approveQrLogin = useMutation(api.qrLogin.approveQrLogin);
  const [isScanning, setIsScanning] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [manualPayload, setManualPayload] = useState("");
  const [pendingPayload, setPendingPayload] = useState<QrLoginPayload | null>(null);
  const [scanMessage, setScanMessage] = useState("");
  const [scanError, setScanError] = useState("");
  const preview = useQuery(
    api.qrLogin.getQrLoginPreview,
    pendingPayload
      ? {
          sessionToken,
          requestId: pendingPayload.requestId,
          secret: pendingPayload.secret,
        }
      : "skip"
  );

  const stopScanner = () => {
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setIsScanning(false);
  };

  useEffect(
    () => () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    },
    []
  );

  const approvePending = async (payload = pendingPayload) => {
    if (!payload) return;
    setIsApproving(true);
    setScanError("");
    setScanMessage("QR found. Linking browser...");
    try {
      const result = await approveQrLogin({
        sessionToken,
        requestId: payload.requestId,
        secret: payload.secret,
        approverDeviceId: currentDeviceId || undefined,
        approverDeviceName: currentDeviceName || "Mobile device",
      });
      setPendingPayload(null);
      setManualPayload("");
      setScanMessage(`Linked ${result.displayName}.`);
      toast.success("Web login approved.");
    } catch (error) {
      setScanError(error instanceof Error ? error.message : "Could not approve QR login.");
    } finally {
      setIsApproving(false);
    }
  };

  const handleRawPayload = (rawValue: string) => {
    const parsed = parseQrLoginPayload(rawValue.trim());
    if (!parsed) {
      setScanError("This is not a ConvoSphere login QR.");
      return;
    }
    setPendingPayload(parsed);
    setScanError("");
    setScanMessage("QR found. Linking browser...");
    stopScanner();
    void approvePending(parsed);
  };

  const readQrFromCanvas = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) {
      return null;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(imageData.data, canvas.width, canvas.height, {
      inversionAttempts: "attemptBoth",
    })?.data ?? null;
  };

  const startScanner = async () => {
    setScanError("");
    setScanMessage("");
    setPendingPayload(null);
    const Detector = (window as Window & { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanError("Camera access is not available in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
      });
      streamRef.current = stream;
      setIsScanning(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const detector = Detector ? new Detector({ formats: ["qr_code"] }) : null;
      let detectorFailed = false;
      const scanFrame = async () => {
        if (!videoRef.current || !streamRef.current) return;
        let rawValue: string | null | undefined;
        try {
          if (detector && !detectorFailed) {
            const results = await detector.detect(videoRef.current);
            rawValue = results[0]?.rawValue;
          }
        } catch {
          detectorFailed = true;
        }

        rawValue = rawValue || readQrFromCanvas();
        if (rawValue) {
          handleRawPayload(rawValue);
          return;
        }

        animationRef.current = requestAnimationFrame(scanFrame);
      };
      animationRef.current = requestAnimationFrame(scanFrame);
    } catch (error) {
      setScanError(error instanceof Error ? error.message : "Camera permission was blocked.");
      stopScanner();
    }
  };

  return (
    <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">Link web</p>
          <p className="mt-1 text-sm leading-6 text-app-muted">Scan the desktop QR.</p>
        </div>
        {isScanning ? (
          <button
            type="button"
            onClick={stopScanner}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-app bg-[var(--app-panel)] text-app-muted"
            aria-label="Stop scanner"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="mt-4 overflow-hidden border border-app bg-[var(--app-panel)]">
        <video
          ref={videoRef}
          muted
          playsInline
          className={cn("aspect-video w-full object-cover", isScanning ? "block" : "hidden")}
        />
        <canvas ref={canvasRef} className="hidden" />
        {!isScanning ? (
          <button
            type="button"
            onClick={() => void startScanner()}
            className="flex aspect-video w-full flex-col items-center justify-center gap-3 text-app-muted transition hover:bg-panel-soft hover:text-app"
          >
            <Camera className="h-7 w-7" />
            <span className="text-sm font-semibold">Scan QR</span>
          </button>
        ) : null}
      </div>

      <div className="mt-3 grid gap-2">
        <textarea
          value={manualPayload}
          onChange={(event) => setManualPayload(event.target.value)}
          rows={2}
          placeholder="Paste QR data"
          className="rounded-xl border border-app bg-[var(--app-panel)] px-3 py-2 text-sm text-app outline-none placeholder:text-app-muted"
        />
        <button
          type="button"
          onClick={() => handleRawPayload(manualPayload)}
          disabled={!manualPayload.trim()}
          className="rounded-full border border-app bg-[var(--app-panel)] px-4 py-2 text-sm font-semibold text-app disabled:opacity-50"
        >
          Check
        </button>
      </div>

      {pendingPayload ? (
        <div className={cn(settingsInsetCardClass, "mt-3")}>
          <div className="flex items-start gap-3 text-app">
            <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-[var(--app-cyan)]" />
            <div className="min-w-0">
              <p className="font-semibold">{preview?.ok ? preview.requesterDeviceName : "Web browser"}</p>
              {preview?.ok ? (
                <div className="mt-2 space-y-1 text-xs text-app-muted">
                  <p>Origin: {preview.requesterOrigin || "Unknown"}</p>
                  <p>Platform: {preview.requesterPlatform || "Unknown"}</p>
                  <p className="break-words">Browser: {preview.requesterUserAgent || "Unknown"}</p>
                </div>
              ) : null}
            </div>
          </div>
          <div className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--app-accent)] px-4 py-2 text-sm font-semibold text-white">
            {isApproving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            {isApproving ? "Linking..." : "Ready to link"}
          </div>
          {preview?.ok === false ? (
            <p className="mt-2 text-xs text-[var(--app-accent)]">This QR is {preview.reason}.</p>
          ) : null}
        </div>
      ) : null}

      {scanMessage ? <p className="mt-3 text-xs text-[var(--app-cyan)]">{scanMessage}</p> : null}
      {scanError ? <p className="mt-3 text-xs text-[var(--app-accent)]">{scanError}</p> : null}
    </div>
  );
}

export default function SettingsTab({
  settingsView,
  settingsTitle,
  settingsMenuItems,
  user,
  sessionToken,
  theme,
  profileDraft,
  currentSettings,
  mediaUsage,
  pendingMediaUploads,
  soundPreferences,
  filteredChats,
  statusStories,
  friends,
  blockedUsers,
  youtubeLibrary,
  starredMessages,
  encryptionReady,
  isUploadingAvatar,
  avatarFileName,
  isEnhancingBio,
  chatCacheEnabled,
  isBackingUpChats,
  backupPassphrase,
  lastChatBackupAt,
  currentDeviceId,
  currentDeviceName,
  currentPublicKeyFingerprint,
  deviceKeys,
  keyChangeEvents,
  moderationAccess,
  avatarInputRef,
  notificationToneInputRef,
  ringtoneInputRef,
  settingsInsetCardClass,
  settingsSoftButtonClass,
  settingsSoftChipClass,
  setSettingsView,
  setProfileDraft,
  setBackupPassphrase,
  toggleTheme,
  signOut,
  deleteAccount,
  handleAvatarUpload,
  handleEnhanceBio,
  handleProfileSave,
  handleSettingsToggle,
  handleCustomToneUpload,
  updateSoundPreferences,
  handleChatBackupToggle,
  handleBackupChatsToDrive,
  handleVerifyCurrentDevice,
  handleRevokeDeviceKey,
  handleRemoveFriend,
  handleUnblockUser,
  handleReportUser,
  handleOpenChat,
}: SettingsTabProps) {
  const [appealReason, setAppealReason] = useState("");
  const [appealTargetType, setAppealTargetType] = useState<
    "account_restriction" | "report_action" | "content_removal" | "other"
  >("account_restriction");
  const createAppeal = useMutation(api.moderation.createAppeal);
  const myAppeals = (useQuery(api.moderation.listMyAppeals, { sessionToken }) ?? []) as ModerationAppealRecord[];
  const submitAppeal = async () => {
    try {
      await createAppeal({
        sessionToken,
        targetType: appealTargetType,
        reason: appealReason,
      });
      setAppealReason("");
      toast.success("Appeal submitted.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit appeal.");
    }
  };
  return (
              <section className="convo-settings-view flex h-full min-h-0 flex-col overflow-hidden border border-app bg-app xl:grid xl:grid-cols-[400px_minmax(0,1fr)]">
                <aside className="flex min-h-[320px] flex-col bg-panel-strong xl:min-h-0 xl:border-r xl:border-app">
                  <header className="flex h-[108px] shrink-0 items-end border-b border-app bg-panel-strong px-5 pb-4 pt-10 shadow-sm">
                    <div className="flex items-center gap-6 text-app">
                      {settingsView !== "main" && (
                        <button
                          type="button"
                          onClick={() => {
                            SoundManager.playModalClose();
                            setSettingsView("main");
                          }}
                          className="transition hover:text-app-muted"
                        >
                          <ArrowLeft className="h-6 w-6" />
                        </button>
                      )}
                      <h1 className="text-xl font-medium">{settingsTitle}</h1>
                    </div>
                  </header>

                  <div className="flex-1 overflow-y-auto pb-24 scrollbar-thin lg:pb-0">
                    {settingsView === "main" && (
                      <div className="flex flex-col">
                        <button
                          type="button"
                          onClick={() => {
                            SoundManager.playModalOpen();
                            setSettingsView("profile");
                          }}
                          className="flex items-center gap-4 border-b border-app px-5 py-4 transition hover:bg-panel-soft"
                        >
                          <div className={cn("rounded-full ring-2 ring-[rgb(var(--app-accent-rgb)/0.24)] ring-offset-2", "ring-offset-[var(--app-panel)]")}>
                            <Avatar user={user} fallback={getDisplayName(user)} size="lg" />
                          </div>
                          <div className="flex flex-col text-left">
                            <span className="text-[17px] text-app">{getDisplayName(user)}</span>
                            <span className="line-clamp-1 text-[13px] text-app-muted">
                              {user?.bio || user?.statusMessage || "Hey there! I am using ConvoSphere."}
                            </span>
                          </div>
                        </button>

                        <div className="px-5 pb-2 pt-4 xl:hidden">
                          <button
                            type="button"
                            onClick={() => {
                              SoundManager.playModalOpen();
                              setSettingsView("connections");
                            }}
                            className="flex w-full items-center justify-between rounded-[1.35rem] border border-cyan-400/18 bg-[linear-gradient(135deg,rgba(10,160,255,0.14),rgba(255,255,255,0.03))] px-4 py-4 text-left shadow-[0_16px_36px_rgba(10,160,255,0.12)] transition hover:bg-[linear-gradient(135deg,rgba(10,160,255,0.18),rgba(255,255,255,0.05))]"
                          >
                            <div className="flex items-center gap-4">
                              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-app bg-[color:rgba(6,182,212,0.12)] text-[var(--app-cyan)]">
                                <Youtube className="h-5 w-5" />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[16px] text-app">Directory</span>
                                <span className="text-[13px] text-app-muted">Manage YouTube and media-sync access on mobile</span>
                              </div>
                            </div>
                            <ArrowLeft className="h-4 w-4 rotate-180 text-[var(--app-cyan)]/70" />
                          </button>
                        </div>

                        <div className="flex flex-col py-2">
                          {settingsMenuItems.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                SoundManager.playModalOpen();
                                setSettingsView(item.id);
                              }}
                              className={cn(
                                "flex w-full items-center gap-6 px-5 py-3 text-left transition hover:bg-panel-soft",
                                item.id === "devices" && "xl:hidden"
                              )}
                            >
                              <item.icon className="h-6 w-6 shrink-0 text-app-muted" />
                              <div className="flex w-full flex-col border-b border-app pb-3">
                                <span className="text-[16px] text-app">{item.title}</span>
                                <span className="text-[13px] text-app-muted">{item.subtitle}</span>
                              </div>
                            </button>
                          ))}

                          <button
                            type="button"
                            onClick={() => void signOut()}
                            className="mt-2 flex w-full items-center gap-6 px-5 py-4 text-left transition hover:bg-panel-soft"
                          >
                            <LogOut className="h-6 w-6 shrink-0 text-[var(--app-accent)]" />
                            <span className="text-[16px] text-[var(--app-accent)]">Log out</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {settingsView === "profile" && (
                      <form onSubmit={handleProfileSave} className="flex flex-col gap-6 p-6">
                        <div className="mb-2 flex flex-col items-center gap-4">
                          <Avatar user={user} fallback={getDisplayName(user)} size="lg" className="h-32 w-32 border-4 border-[var(--app-panel)] shadow-[0_20px_48px_rgba(17,24,39,0.12)]" />
                          <div className="flex flex-wrap items-center justify-center gap-3">
                            <button
                              type="button"
                              onClick={() => avatarInputRef.current?.click()}
                              disabled={isUploadingAvatar}
                              className="rounded-full bg-[var(--app-cyan)] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_16px_36px_rgba(6,182,212,0.24)] transition hover:-translate-y-0.5 hover:brightness-105 disabled:opacity-60"
                            >
                              {isUploadingAvatar ? "Uploading..." : "Upload avatar"}
                            </button>
                            {avatarFileName ? (
                              <span className="rounded-full border border-app bg-panel-soft px-3 py-2 text-xs text-app-muted">
                                {avatarFileName}
                              </span>
                            ) : null}
                            <input
                              ref={avatarInputRef}
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(event) => {
                                const file = event.target.files?.[0];
                                if (file) {
                                  void handleAvatarUpload(file);
                                }
                                event.target.value = "";
                              }}
                            />
                          </div>
                        </div>

                        {[
                          { label: "Name", value: profileDraft.displayName, key: "displayName", placeholder: "Full name" },
                        ].map((field) => (
                          <div key={field.key} className="flex flex-col">
                            <label className="mb-1 text-[13px] font-medium text-[var(--app-accent)]">{field.label}</label>
                            <input
                              name={field.key}
                              value={field.value}
                              onChange={(event) =>
                                setProfileDraft((current) => ({ ...current, [field.key]: event.target.value }))
                              }
                              placeholder={field.placeholder}
                              className="border-b border-app bg-transparent py-1.5 text-[15px] text-app outline-none transition placeholder:text-app-muted/70 focus:border-[var(--app-cyan)]"
                            />
                          </div>
                        ))}

                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-3">
                            <label className="mb-1 text-[13px] font-medium text-[var(--app-accent)]">About</label>
                            <button
                              type="button"
                              onClick={() => void handleEnhanceBio()}
                              disabled={isEnhancingBio}
                              className="inline-flex items-center gap-2 rounded-full border border-app bg-[color:rgba(6,182,212,0.12)] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--app-cyan)] transition hover:bg-[color:rgba(6,182,212,0.18)] disabled:opacity-60"
                            >
                              {isEnhancingBio ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                              Enhance
                            </button>
                          </div>
                          <textarea
                            name="about"
                            value={profileDraft.bio}
                            onChange={(event) =>
                              setProfileDraft((current) => ({
                                ...current,
                                bio: event.target.value,
                                statusMessage: event.target.value,
                              }))
                            }
                            rows={3}
                            placeholder="About you"
                            className="rounded-2xl border border-app bg-panel-soft px-4 py-3 text-[15px] leading-6 text-app outline-none transition placeholder:text-app-muted/70 focus:border-[var(--app-cyan)]"
                          />
                        </div>

                        <button
                          type="submit"
                          className="mt-4 rounded-full bg-[var(--app-cyan)] py-3 font-medium text-white shadow-lg shadow-cyan-500/20 transition hover:-translate-y-0.5 hover:brightness-105"
                        >
                          Save Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteAccount()}
                          className="mt-2 text-sm text-app-muted transition hover:text-[var(--app-accent)]"
                        >
                          Delete my account
                        </button>
                      </form>
                    )}

                    {settingsView === "appearance" && (
                      <div className="flex flex-col gap-6 p-6">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--app-accent)]">
                            Theme System
                          </p>
                          <h2 className="mt-1 font-display text-xl font-semibold text-app">Appearance & Styling</h2>
                          <p className="mt-1 text-xs text-app-muted leading-relaxed">
                            ConvoSphere features two synchronized aesthetic designs. Choose your preferred display mode or switch any time.
                          </p>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          {/* Light Mode Card */}
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              if (theme !== "light") {
                                toggleTheme();
                                SoundManager.playUIClick();
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                if (theme !== "light") {
                                  toggleTheme();
                                  SoundManager.playUIClick();
                                }
                              }
                            }}
                            className={cn(
                              "group relative flex flex-col overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 cursor-pointer",
                              theme === "light"
                                ? "border-[var(--app-accent)] bg-panel-soft shadow-md ring-2 ring-[var(--app-accent)]/30"
                                : "border-app bg-panel-soft/50 hover:bg-panel-soft hover:border-app"
                            )}
                          >
                            <div className="flex items-center justify-between">
                              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#df5638]/15 text-[#df5638]">
                                <SunMedium className="h-5 w-5 transition-transform duration-300 group-hover:rotate-45" />
                              </span>
                              {theme === "light" ? (
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--app-accent)] text-white shadow-sm">
                                  <Check className="h-3.5 w-3.5" />
                                </span>
                              ) : (
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-app-muted">Select</span>
                              )}
                            </div>

                            <div className="mt-4">
                              <h3 className="text-base font-semibold text-app">Light Mode</h3>
                              <p className="text-xs text-[var(--app-accent)] font-medium">Warm Editorial</p>
                              <p className="mt-1.5 text-xs leading-relaxed text-app-muted">
                                Crisp, warm editorial aesthetic with elegant cream paper canvases, coral-crimson accents, and refined borders.
                              </p>
                            </div>

                            {/* Mini preview bar */}
                            <div className="mt-4 rounded-xl border border-[#d8c8ae] bg-[#f5eddf] p-3 text-[#1e2730] shadow-inner">
                              <div className="flex items-center justify-between">
                                <span className="h-2.5 w-12 rounded-full bg-[#df5638]" />
                                <span className="text-[10px] font-bold text-[#68716b]">#F5EDDF</span>
                              </div>
                              <div className="mt-2 flex gap-1.5">
                                <span className="h-4 flex-1 rounded bg-[#fffaf0] border border-[#d8c8ae]" />
                                <span className="h-4 flex-1 rounded bg-[#df5638]" />
                                <span className="h-4 flex-1 rounded bg-[#315a86]" />
                              </div>
                            </div>
                          </div>

                          {/* Dark Mode Card */}
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              if (theme !== "dark") {
                                toggleTheme();
                                SoundManager.playUIClick();
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                if (theme !== "dark") {
                                  toggleTheme();
                                  SoundManager.playUIClick();
                                }
                              }
                            }}
                            className={cn(
                              "group relative flex flex-col overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 cursor-pointer",
                              theme === "dark"
                                ? "border-[var(--app-accent)] bg-panel-soft shadow-md ring-2 ring-[var(--app-accent)]/30 dark:shadow-[0_0_20px_rgba(255,92,119,0.2)]"
                                : "border-app bg-panel-soft/50 hover:bg-panel-soft hover:border-app"
                            )}
                          >
                            <div className="flex items-center justify-between">
                              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#38bdf8]/15 text-[#38bdf8]">
                                <Moon className="h-5 w-5 transition-transform duration-300 group-hover:-rotate-12" />
                              </span>
                              {theme === "dark" ? (
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--app-accent)] text-white shadow-sm">
                                  <Check className="h-3.5 w-3.5" />
                                </span>
                              ) : (
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-app-muted">Select</span>
                              )}
                            </div>

                            <div className="mt-4">
                              <h3 className="text-base font-semibold text-app">Dark Mode</h3>
                              <p className="text-xs text-[var(--app-accent)] font-medium">Midnight Sapphire</p>
                              <p className="mt-1.5 text-xs leading-relaxed text-app-muted">
                                Obsidian and deep sapphire canvases with luminous coral highlights, cyan accents, and elevated dark surfaces.
                              </p>
                            </div>

                            {/* Mini preview bar */}
                            <div className="mt-4 rounded-xl border border-[#263852] bg-[#0d1520] p-3 text-[#f1f5f9] shadow-inner">
                              <div className="flex items-center justify-between">
                                <span className="h-2.5 w-12 rounded-full bg-[#ff5c77]" />
                                <span className="text-[10px] font-bold text-[#94a3b8]">#0D1520</span>
                              </div>
                              <div className="mt-2 flex gap-1.5">
                                <span className="h-4 flex-1 rounded bg-[#162336] border border-[#263852]" />
                                <span className="h-4 flex-1 rounded bg-[#ff5c77]" />
                                <span className="h-4 flex-1 rounded bg-[#38bdf8]" />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Live sample chat bubble preview */}
                        <div className="rounded-2xl border border-app bg-panel-soft p-4">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-app-muted">
                            Live Theme Preview
                          </p>
                          <div className="mt-3 flex flex-col gap-2 rounded-xl border border-app bg-app p-4">
                            <div className="flex justify-start">
                              <div className="max-w-[80%] rounded-2xl rounded-bl-sm border border-app bg-[var(--app-panel)] px-3.5 py-2 text-xs text-app shadow-sm">
                                Welcome to ConvoSphere! How does the interface look?
                              </div>
                            </div>
                            <div className="flex justify-end">
                              <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-[var(--app-accent)] px-3.5 py-2 text-xs text-white shadow-sm">
                                Crystal clear contrast in {theme === "dark" ? "Dark Mode" : "Light Mode"}. Meticulously synchronized!
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {["privacy", "notifications", "chats"].includes(settingsView) && (
                      <div className="flex flex-col py-4">
                        {(
                          settingsView === "privacy"
                            ? [
                                ["lastSeenEnabled", "Last seen and online"],
                                ["readReceiptsEnabled", "Read receipts", "If turned off, you won't send or receive read receipts."],
                                ["quietHoursEnabled", "Quiet hours", "Mute all notifications during nighttime."],
                                ["encryptionEnabled", "End-to-end encryption", "Secure your messages with local encryption keys."],
                              ]
                            : settingsView === "notifications"
                              ? [
                                  ["notificationsEnabled", "Show notifications"],
                                  ["soundsEnabled", "Interaction sounds", "Play sounds for incoming and outgoing messages."],
                                  ["vibrationEnabled", "Vibration"],
                                ]
                              : [["autoTranslateEnabled", "Auto translate", "Automatically translate incoming messages to your language."]]
                        ).map(([key, label, desc]) => {
                          const isChecked = currentSettings[key as keyof typeof currentSettings];
                          return (
                            <div
                              key={key}
                              onClick={() => void handleSettingsToggle(key as keyof typeof currentSettings)}
                              className="flex cursor-pointer items-center justify-between px-5 py-4 transition hover:bg-panel-soft"
                            >
                              <div className="flex flex-col pr-4">
                                <span className="text-[16px] text-app">{label}</span>
                                {desc && <span className="mt-0.5 text-[13px] leading-snug text-app-muted">{desc}</span>}
                              </div>
                              <div className={cn("relative flex h-5 w-9 shrink-0 items-center rounded-full transition-colors", isChecked ? "bg-[var(--app-cyan)]" : "bg-[#cbd5e1]")}>
                                <span className={cn("inline-block h-3.5 w-3.5 rounded-full bg-[var(--app-panel)] transition-transform", isChecked ? "translate-x-5" : "translate-x-1")} />
                              </div>
                            </div>
                          );
                        })}

                        {settingsView === "chats" && (
                          <div className="mt-4 border-t border-app px-5 py-4">
                            <label className="mb-3 block text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--app-accent)]">
                              Theme & Appearance
                            </label>
                            <div className="grid grid-cols-2 gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  if (theme !== "light") {
                                    toggleTheme();
                                    SoundManager.playUIClick();
                                  }
                                }}
                                className={cn(
                                  "relative flex flex-col rounded-2xl border p-3.5 text-left transition",
                                  theme === "light"
                                    ? "border-[var(--app-accent)] bg-panel-soft shadow-sm ring-1 ring-[var(--app-accent)]"
                                    : "border-app bg-panel-soft/60 hover:bg-panel-soft"
                                )}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#df5638]/15 text-[#df5638]">
                                    <SunMedium className="h-4 w-4" />
                                  </span>
                                  {theme === "light" && (
                                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--app-accent)] text-white">
                                      <Check className="h-3 w-3" />
                                    </span>
                                  )}
                                </div>
                                <span className="mt-3 text-sm font-semibold text-app">Light Mode</span>
                                <span className="mt-0.5 text-xs text-app-muted">Warm editorial</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  if (theme !== "dark") {
                                    toggleTheme();
                                    SoundManager.playUIClick();
                                  }
                                }}
                                className={cn(
                                  "relative flex flex-col rounded-2xl border p-3.5 text-left transition",
                                  theme === "dark"
                                    ? "border-[var(--app-accent)] bg-panel-soft shadow-sm ring-1 ring-[var(--app-accent)]"
                                    : "border-app bg-panel-soft/60 hover:bg-panel-soft"
                                )}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#38bdf8]/15 text-[#38bdf8]">
                                    <Moon className="h-4 w-4" />
                                  </span>
                                  {theme === "dark" && (
                                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--app-accent)] text-white">
                                      <Check className="h-3 w-3" />
                                    </span>
                                  )}
                                </div>
                                <span className="mt-3 text-sm font-semibold text-app">Dark Mode</span>
                                <span className="mt-0.5 text-xs text-app-muted">Midnight sapphire</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {settingsView === "privacy" && (
                          <div className="mt-4 space-y-4 border-t border-app px-5 py-4">
                            <div className="rounded-[1.25rem] border border-app bg-panel-soft p-4">
                              <div className="flex items-start gap-3">
                                <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-app bg-[var(--app-panel)] text-[var(--app-accent)]">
                                  <ShieldCheck className="h-5 w-5" />
                                </div>
                                <div>
                                  <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">
                                    Data and safety disclosures
                                  </p>
                                  <p className="mt-2 text-sm leading-6 text-app-muted">
                                    Review what ConvoSphere collects for messaging, media, calls, connected services, reporting, and account safety.
                                  </p>
                                  <div className="mt-4 flex flex-wrap gap-3">
                                    <a
                                      href="/privacy-policy.html"
                                      target="_blank"
                                      rel="noreferrer"
                                      className={settingsSoftChipClass}
                                    >
                                      Privacy policy
                                      <ExternalLink className="ml-2 inline h-3.5 w-3.5" />
                                    </a>
                                    <a
                                      href="/store-data-disclosures.html"
                                      target="_blank"
                                      rel="noreferrer"
                                      className={settingsSoftChipClass}
                                    >
                                      Store data disclosures
                                      <ExternalLink className="ml-2 inline h-3.5 w-3.5" />
                                    </a>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="rounded-[1.25rem] border border-app bg-panel-soft p-4">
                              <div className="flex items-center justify-between gap-3">
                                <div>
                                  <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">
                                    Blocked accounts
                                  </p>
                                  <p className="mt-1 text-sm text-app-muted">
                                    Blocked people cannot find you in search, message you, call you, or send friend requests.
                                  </p>
                                </div>
                                <Ban className="h-5 w-5 text-app-muted" />
                              </div>
                              <div className="mt-4 space-y-3">
                                {blockedUsers.length === 0 ? (
                                  <div className={settingsInsetCardClass}>No blocked accounts.</div>
                                ) : (
                                  blockedUsers.map((block) => (
                                    <div key={block.id} className="flex items-center justify-between gap-3 rounded-[1rem] border border-app bg-[var(--app-panel)] p-3">
                                      <div className="flex min-w-0 items-center gap-3">
                                        <Avatar user={block.user ?? undefined} fallback={getDisplayName(block.user, "Blocked")} />
                                        <div className="min-w-0">
                                          <p className="truncate text-sm font-medium text-app">
                                            {getDisplayName(block.user, "Deleted account")}
                                          </p>
                                          <p className="truncate text-xs text-app-muted">
                                            Blocked {new Date(block.createdAt).toLocaleDateString()}
                                          </p>
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => void handleUnblockUser(block.blockedUserId)}
                                        className="rounded-full border border-app bg-panel-soft px-3 py-1.5 text-xs font-medium text-app transition hover:bg-[var(--app-panel)]"
                                      >
                                        Unblock
                                      </button>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        {settingsView === "notifications" && (
                          <div className="mt-4 border-t border-app px-5 py-4">
                            <div className="rounded-[1.25rem] border border-app bg-panel-soft p-4">
                              <div className="flex items-center justify-between gap-3">
                                <div>
                                  <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">
                                    Notification Tone
                                  </p>
                                  <p className="mt-1 text-[13px] text-app-muted">
                                    Pick a message alert sound or upload your own clip.
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => SoundManager.previewNotificationTone()}
                                  className={settingsSoftChipClass}
                                >
                                  Preview
                                </button>
                              </div>

                              <div className="mt-4 grid gap-2">
                                {NOTIFICATION_TONE_OPTIONS.map((tone) => (
                                  <button
                                    key={tone.id}
                                    type="button"
                                    onClick={() =>
                                      updateSoundPreferences((current) => ({
                                        ...current,
                                        notificationTone: tone.id,
                                      }))
                                    }
                                    className={cn(
                                      "rounded-[1rem] border px-4 py-3 text-left transition",
                                      soundPreferences.notificationTone === tone.id
                                        ? "border-[var(--app-cyan)]/40 bg-[color:rgba(6,182,212,0.12)]"
                                        : theme === "light"
                                          ? "border-app bg-[var(--app-panel)] hover:bg-panel-soft"
                                          : "border-app bg-[var(--app-panel)] hover:bg-panel-soft"
                                    )}
                                  >
                                    <div className="flex items-center justify-between gap-3">
                                      <div>
                                        <p className="text-sm font-medium text-app">{tone.label}</p>
                                        <p className="mt-1 text-xs text-app-muted">{tone.description}</p>
                                      </div>
                                      {soundPreferences.notificationTone === tone.id ? (
                                        <span className="rounded-full bg-[var(--app-cyan)] px-2 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white">
                                          Active
                                        </span>
                                      ) : null}
                                    </div>
                                  </button>
                                ))}
                              </div>

                              <div className="mt-4 flex flex-wrap items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => notificationToneInputRef.current?.click()}
                                  className={settingsSoftChipClass}
                                >
                                  Upload Custom Notification
                                </button>
                                <span className="text-sm text-app-muted">
                                  {soundPreferences.customNotificationToneName || "No custom notification clip selected"}
                                </span>
                              </div>
                              <input
                                ref={notificationToneInputRef}
                                type="file"
                                accept="audio/*"
                                className="hidden"
                                onChange={(event) => void handleCustomToneUpload(event, "notification")}
                              />
                            </div>

                            <div className="mt-4 rounded-[1.25rem] border border-app bg-panel-soft p-4">
                              <div className="flex items-center justify-between gap-3">
                                <div>
                                  <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">
                                    Ringtone
                                  </p>
                                  <p className="mt-1 text-[13px] text-app-muted">
                                    Choose how incoming and outgoing call rings sound.
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => SoundManager.previewRingtoneTone()}
                                  className="rounded-full border border-app bg-[var(--app-panel)] px-4 py-2 text-xs font-medium uppercase tracking-[0.16em] text-app transition hover:bg-panel-soft"
                                >
                                  Preview
                                </button>
                              </div>

                              <div className="mt-4 grid gap-2">
                                {RINGTONE_OPTIONS.map((tone) => (
                                  <button
                                    key={tone.id}
                                    type="button"
                                    onClick={() =>
                                      updateSoundPreferences((current) => ({
                                        ...current,
                                        ringtoneTone: tone.id,
                                      }))
                                    }
                                    className={cn(
                                      "rounded-[1rem] border px-4 py-3 text-left transition",
                                      soundPreferences.ringtoneTone === tone.id
                                        ? "border-[var(--app-cyan)]/40 bg-[color:rgba(6,182,212,0.12)]"
                                        : theme === "light"
                                          ? "border-app bg-[var(--app-panel)] hover:bg-panel-soft"
                                          : "border-app bg-[var(--app-panel)] hover:bg-panel-soft"
                                    )}
                                  >
                                    <div className="flex items-center justify-between gap-3">
                                      <div>
                                        <p className="text-sm font-medium text-app">{tone.label}</p>
                                        <p className="mt-1 text-xs text-app-muted">{tone.description}</p>
                                      </div>
                                      {soundPreferences.ringtoneTone === tone.id ? (
                                        <span className="rounded-full bg-[var(--app-cyan)] px-2 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white">
                                          Active
                                        </span>
                                      ) : null}
                                    </div>
                                  </button>
                                ))}
                              </div>

                              <div className="mt-4 flex flex-wrap items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => ringtoneInputRef.current?.click()}
                                  className={settingsSoftChipClass}
                                >
                                  Upload Custom Ringtone
                                </button>
                                <span className="text-sm text-app-muted">
                                  {soundPreferences.customRingtoneName || "No custom ringtone selected"}
                                </span>
                              </div>
                              <input
                                ref={ringtoneInputRef}
                                type="file"
                                accept="audio/*"
                                className="hidden"
                                onChange={(event) => void handleCustomToneUpload(event, "ringtone")}
                              />
                            </div>

                            <div className="mt-4 rounded-[1.25rem] border border-app bg-panel-soft p-4">
                              <label className="block text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">
                                Sound Volume
                              </label>
                              <input
                                type="range"
                                min={0}
                                max={1}
                                step={0.01}
                                value={soundPreferences.volume}
                                onChange={(event) =>
                                  updateSoundPreferences((current) => ({
                                    ...current,
                                    volume: Number(event.target.value),
                                  }))
                                }
                                className="mt-4 w-full accent-[var(--app-cyan)]"
                              />
                              <div className="mt-2 flex items-center justify-between text-xs text-app-muted">
                                <span>Quiet</span>
                                <span>{Math.round(soundPreferences.volume * 100)}%</span>
                                <span>Loud</span>
                              </div>
                            </div>
                          </div>
                        )}

                        {settingsView === "chats" && (
                          <div className="mt-4 space-y-6 border-t border-app px-5 py-5">
                            <div>
                              <label className="mb-3 block text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--app-accent)]">
                                Theme & Appearance
                              </label>
                              <div className="grid grid-cols-2 gap-4">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (theme !== "light") {
                                      toggleTheme();
                                      SoundManager.playUIClick();
                                    }
                                  }}
                                  className={cn(
                                    "relative flex flex-col rounded-2xl border p-4 text-left transition",
                                    theme === "light"
                                      ? "border-[var(--app-accent)] bg-panel-soft shadow-sm ring-1 ring-[var(--app-accent)]"
                                      : "border-app bg-panel-soft/60 hover:bg-panel-soft"
                                  )}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#df5638]/15 text-[#df5638]">
                                      <SunMedium className="h-4 w-4" />
                                    </span>
                                    {theme === "light" && (
                                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--app-accent)] text-white">
                                        <Check className="h-3 w-3" />
                                      </span>
                                    )}
                                  </div>
                                  <span className="mt-4 text-base font-semibold text-app">Light Mode</span>
                                  <span className="mt-1 text-xs leading-5 text-app-muted">Warm editorial canvas with crisp contrast</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (theme !== "dark") {
                                      toggleTheme();
                                      SoundManager.playUIClick();
                                    }
                                  }}
                                  className={cn(
                                    "relative flex flex-col rounded-2xl border p-4 text-left transition",
                                    theme === "dark"
                                      ? "border-[var(--app-accent)] bg-panel-soft shadow-sm ring-1 ring-[var(--app-accent)]"
                                      : "border-app bg-panel-soft/60 hover:bg-panel-soft"
                                  )}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#38bdf8]/15 text-[#38bdf8]">
                                      <Moon className="h-4 w-4" />
                                    </span>
                                    {theme === "dark" && (
                                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--app-accent)] text-white">
                                        <Check className="h-3 w-3" />
                                      </span>
                                    )}
                                  </div>
                                  <span className="mt-4 text-base font-semibold text-app">Dark Mode</span>
                                  <span className="mt-1 text-xs leading-5 text-app-muted">Midnight sapphire with neon highlights</span>
                                </button>
                              </div>
                            </div>

                            <div className="rounded-[1.25rem] border border-app bg-panel-soft p-4">
                              <label className="mb-1 block text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--app-accent)]">Brand Accent Color</label>
                              <p className="mb-3 text-xs leading-5 text-app-muted">Customize your primary accent highlight color across the app.</p>
                              <div className="flex items-center gap-3">
                                <input
                                  value={profileDraft.accentColor}
                                  onChange={(event) =>
                                    setProfileDraft((current) => ({ ...current, accentColor: event.target.value }))
                                  }
                                  placeholder={getDefaultBrandColor()}
                                  className="flex-1 rounded-xl border border-app bg-[var(--app-panel)] px-3 py-2 text-sm text-app outline-none transition placeholder:text-app-muted/70 focus:border-[var(--app-cyan)]"
                                />
                                <span
                                  className="h-9 w-9 rounded-full border border-app shadow-inner shrink-0"
                                  style={{ backgroundColor: profileDraft.accentColor || getDefaultBrandColor() }}
                                />
                              </div>
                              <button
                                type="button"
                                onClick={(event) => {
                                  void handleProfileSave(event as unknown as FormEvent);
                                }}
                                className="button-accent mt-3 rounded-full px-5 py-2 text-sm font-semibold shadow-sm"
                              >
                                Save Brand Color
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {settingsView === "moderation" && moderationAccess.isModerator && (
                      <ModerationOpsPanel
                        sessionToken={sessionToken}
                        softButtonClass={settingsSoftButtonClass}
                        insetCardClass={settingsInsetCardClass}
                      />
                    )}

                    {settingsView === "security" && moderationAccess.role === "admin" && (
                      <SecurityOpsPanel
                        sessionToken={sessionToken}
                        softButtonClass={settingsSoftButtonClass}
                        insetCardClass={settingsInsetCardClass}
                      />
                    )}

                    {settingsView === "account" && (
                      <div className="flex flex-col gap-4 p-5">
                        <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
                          <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">Security</p>
                          <div className="mt-4 space-y-3 text-sm text-app-muted">
                            <div className={settingsInsetCardClass}>
                              Encryption keys: <span className="text-app">{encryptionReady ? "Ready" : "Setting up"}</span>
                            </div>
                            <div className={settingsInsetCardClass}>
                              Current device: <span className="text-app">{currentDeviceName || "This browser"}</span>
                            </div>
                            <div className={settingsInsetCardClass}>
                              Device fingerprint:
                              <span className="mt-2 block break-all font-mono text-xs text-app">
                                {formatKeyFingerprint(currentPublicKeyFingerprint) || "Pending"}
                              </span>
                            </div>
                            <div className={settingsInsetCardClass}>
                              Active session: <span className="text-app">{sessionToken ? "Signed in" : "Signed out"}</span>
                            </div>
                          </div>
                          <div className="mt-4 flex flex-wrap gap-3">
                            <button
                              type="button"
                              onClick={() => void handleVerifyCurrentDevice()}
                              disabled={!currentDeviceId || !currentPublicKeyFingerprint}
                              className={settingsSoftButtonClass}
                            >
                              Verify this device
                            </button>
                          </div>
                          <div className="mt-5 rounded-[1.25rem] border border-app bg-[var(--app-panel)] p-4">
                            <p className="text-[12px] font-medium uppercase tracking-[0.18em] text-app-muted">
                              Device keys
                            </p>
                            <div className="mt-3 space-y-3">
                              {deviceKeys.length === 0 ? (
                                <div className={settingsInsetCardClass}>No device keys registered yet.</div>
                              ) : (
                                deviceKeys.map((device) => (
                                  <div key={device.id} className="rounded-[1rem] border border-app bg-panel-soft p-3">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                      <div>
                                        <p className="text-sm font-medium text-app">
                                          {device.deviceName}
                                          {device.deviceId === currentDeviceId ? " (current)" : ""}
                                        </p>
                                        <p className="mt-1 font-mono text-[11px] leading-5 text-app-muted">
                                          {formatKeyFingerprint(device.publicKeyFingerprint).slice(0, 59)}
                                        </p>
                                      </div>
                                      <span className={cn(
                                        "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em]",
                                        device.revokedAt
                                          ? "bg-[var(--app-accent)]/10 text-[var(--app-accent)]"
                                          : device.verifiedAt
                                            ? "bg-emerald-500/12 text-emerald-600"
                                            : "bg-amber-500/12 text-amber-600"
                                      )}>
                                        {device.revokedAt ? "Revoked" : device.verifiedAt ? "Verified" : "Unverified"}
                                      </span>
                                    </div>
                                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-app-muted">
                                      <span>Last seen {new Date(device.lastSeenAt).toLocaleString()}</span>
                                      {device.deviceId !== currentDeviceId && !device.revokedAt ? (
                                        <button
                                          type="button"
                                          onClick={() => void handleRevokeDeviceKey(device.deviceId)}
                                          className="font-medium text-[var(--app-accent)] hover:underline"
                                        >
                                          Revoke
                                        </button>
                                      ) : null}
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                          {keyChangeEvents.length > 0 ? (
                            <div className="mt-4 rounded-[1.25rem] border border-amber-400/30 bg-amber-500/10 p-4">
                              <p className="text-[12px] font-medium uppercase tracking-[0.18em] text-amber-700">
                                Key change history
                              </p>
                              <div className="mt-3 space-y-2 text-xs text-amber-800">
                                {keyChangeEvents.slice(0, 4).map((event) => (
                                  <div key={event.id} className="rounded-xl bg-amber-100/50 px-3 py-2">
                                    <p>{event.deviceName || "Device"} changed keys {formatDistanceToNowStrict(event.createdAt, { addSuffix: true })}</p>
                                    <p className="mt-1 font-mono">
                                      {formatKeyFingerprint(event.nextPublicKeyFingerprint).slice(0, 39)}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </div>
                        <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
                          <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">Identity</p>
                          <div className="mt-4 space-y-3 text-sm text-app-muted">
                            <div className={settingsInsetCardClass}>{user?.email || "No email available"}</div>
                            <div className={settingsInsetCardClass}>ConvoNumber: <span className="text-app">{user?.virtualNumber || "Not assigned"}</span></div>
                            <div className={settingsInsetCardClass}>
                              Member since {user ? formatDistanceToNowStrict(user.createdAt, { addSuffix: true }) : "unknown"}
                            </div>
                            <div className={settingsInsetCardClass}>
                              Moderation status: <span className="text-app">{moderationAccess.moderationStatus}</span>
                              {moderationAccess.restrictedUntil ? (
                                <span className="ml-2 text-app-muted">
                                  until {new Date(moderationAccess.restrictedUntil).toLocaleString()}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>
                        <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
                          <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">Appeals</p>
                          <p className="mt-2 text-sm leading-6 text-app-muted">
                            Ask moderators to review an account limit, report action, or removed content decision.
                          </p>
                          <div className="mt-4 grid gap-3 md:grid-cols-[220px_minmax(0,1fr)_auto]">
                            <select
                              value={appealTargetType}
                              onChange={(event) => setAppealTargetType(event.target.value as typeof appealTargetType)}
                              className="rounded-2xl border border-app bg-[var(--app-panel)] px-4 py-3 text-sm text-app outline-none"
                            >
                              <option value="account_restriction">Account restriction</option>
                              <option value="report_action">Report action</option>
                              <option value="content_removal">Content removal</option>
                              <option value="other">Other</option>
                            </select>
                            <textarea
                              value={appealReason}
                              onChange={(event) => setAppealReason(event.target.value)}
                              rows={2}
                              placeholder="Explain why this should be reviewed"
                              className="rounded-2xl border border-app bg-[var(--app-panel)] px-4 py-3 text-sm text-app outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => void submitAppeal()}
                              className={settingsSoftButtonClass}
                            >
                              Submit
                            </button>
                          </div>
                          {myAppeals.length > 0 ? (
                            <div className="mt-4 grid gap-2">
                              {myAppeals.slice(0, 3).map((appeal) => (
                                <div key={appeal.id} className="rounded-2xl border border-app bg-[var(--app-panel)] p-3 text-sm">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-medium text-app">{appeal.targetType}</span>
                                    <span className="rounded-full border border-app px-2 py-1 text-xs text-app-muted">{appeal.status}</span>
                                  </div>
                                  <p className="mt-2 line-clamp-2 text-app-muted">{appeal.reason}</p>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-3">
                          <button
                            type="button"
                            onClick={() => void signOut()}
                            className={settingsSoftButtonClass}
                          >
                            Sign out
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteAccount()}
                            className="rounded-full bg-[var(--app-accent)] px-5 py-3 text-sm font-medium text-white transition hover:brightness-110"
                          >
                            Delete account
                          </button>
                        </div>
                      </div>
                    )}

                    {settingsView === "starred" && (
                      <div className="flex flex-col gap-4 p-5">
                        <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
                          <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">
                            Starred messages
                          </p>
                          <div className="mt-4 space-y-3">
                            {starredMessages.length === 0 ? (
                              <div className={settingsInsetCardClass}>Star messages from the message menu to collect them here.</div>
                            ) : (
                              starredMessages.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => handleOpenChat(item.chatId)}
                                  className="block w-full rounded-[1rem] border border-app bg-[var(--app-panel)] p-4 text-left transition hover:bg-panel-soft"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-sm font-semibold text-app">{item.chatTitle}</span>
                                    <span className="text-[11px] uppercase tracking-[0.16em] text-app-muted">
                                      {formatDistanceToNowStrict(item.starredAt, { addSuffix: true })}
                                    </span>
                                  </div>
                                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-app-muted">
                                    {item.messageType === "sticker"
                                      ? `Sticker ${item.content}`
                                      : item.messageType === "gif"
                                        ? "GIF"
                                        : item.content || item.messageType}
                                  </p>
                                  <p className="mt-2 text-xs text-app-muted">From {item.senderName}</p>
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {settingsView === "storage" && (
                      <div className="grid gap-4 p-5 md:grid-cols-2">
                        {[
                          ["Chat threads", String(filteredChats.length)],
                          ["Status items", String(statusStories.length)],
                          ["Connected friends", String(friends.length)],
                          ["Media assets", String(mediaUsage.assetCount)],
                        ].map(([label, value]) => (
                          <div key={label} className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
                            <p className="text-sm text-app-muted">{label}</p>
                            <p className="mt-2 text-3xl font-semibold text-app">{value}</p>
                          </div>
                        ))}
                        <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5 md:col-span-2">
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                              <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">Media quota</p>
                              <p className="mt-2 text-sm leading-6 text-app-muted">
                                {formatBytes(mediaUsage.bytesUsed)} used of {formatBytes(mediaUsage.bytesQuota)}
                                {mediaUsage.bytesReserved > 0 ? `, ${formatBytes(mediaUsage.bytesReserved)} reserved for active uploads` : ""}.
                              </p>
                            </div>
                            <div className="rounded-full border border-app bg-[var(--app-panel)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-app-muted">
                              {pendingMediaUploads} resumable
                            </div>
                          </div>
                          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--app-panel)]">
                            <div
                              className="h-full rounded-full bg-[linear-gradient(90deg,var(--app-cyan),var(--app-accent))]"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(((mediaUsage.bytesUsed + mediaUsage.bytesReserved) / Math.max(1, mediaUsage.bytesQuota)) * 100)
                                )}%`,
                              }}
                            />
                          </div>
                          <div className="mt-4 grid gap-3 text-sm text-app-muted md:grid-cols-3">
                            <div className={settingsInsetCardClass}>Available: {formatBytes(mediaUsage.bytesAvailable)}</div>
                            <div className={settingsInsetCardClass}>Resumable upload queue: {pendingMediaUploads}</div>
                            <div className={settingsInsetCardClass}>YouTube library: {youtubeLibrary.length}</div>
                          </div>
                        </div>
                        <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5 md:col-span-2">
                          <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">Data preferences</p>
                          <div className="mt-4 grid gap-3 text-sm text-app-muted md:grid-cols-3">
                            <div className={settingsInsetCardClass}>Photos: generated thumbnails and CDN-ready URLs</div>
                            <div className={settingsInsetCardClass}>Videos: thumbnailed, scanned, transcode-ready</div>
                            <div className={settingsInsetCardClass}>Docs: scanned, quota tracked, retention cleaned</div>
                          </div>
                        </div>
                        <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5 md:col-span-2">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">Session chat cache</p>
                              <p className="mt-2 text-sm leading-6 text-app-muted">
                                Keep an encrypted JSON cache of opened chats on this computer until the browser session ends.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={handleChatBackupToggle}
                              className={cn(
                                "relative mt-1 flex h-5 w-9 shrink-0 items-center rounded-full transition-colors",
                                chatCacheEnabled ? "bg-[var(--app-cyan)]" : "bg-[#cbd5e1]"
                              )}
                              aria-pressed={chatCacheEnabled}
                              aria-label="Toggle session chat cache"
                            >
                              <span
                                className={cn(
                                  "inline-block h-3.5 w-3.5 rounded-full bg-[var(--app-panel)] transition-transform",
                                  chatCacheEnabled ? "translate-x-5" : "translate-x-1"
                                )}
                              />
                            </button>
                          </div>
                          <div className="mt-5 flex flex-wrap items-center gap-3">
                            <label className="flex min-w-[18rem] flex-1 flex-col gap-2">
                              <span className="text-xs uppercase tracking-[0.18em] text-app-muted">
                                Backup passphrase
                              </span>
                              <input
                                type="password"
                                value={backupPassphrase}
                                onChange={(event) => setBackupPassphrase(event.target.value)}
                                placeholder="At least 12 characters"
                                className="rounded-xl border border-app bg-[var(--app-panel)] px-4 py-3 text-sm text-app outline-none placeholder:text-app-muted focus:border-[var(--app-cyan)]"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => void handleBackupChatsToDrive()}
                              disabled={isBackingUpChats}
                              className="rounded-full bg-[var(--app-accent)] px-4 py-2 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-60"
                            >
                              {isBackingUpChats ? "Encrypting backup..." : "Back up encrypted file to Google Drive"}
                            </button>
                            <span className="text-xs uppercase tracking-[0.18em] text-app-muted">
                              {lastChatBackupAt
                                ? `Last backup ${new Date(lastChatBackupAt).toLocaleString()}`
                                : "No Drive backup yet"}
                            </span>
                          </div>
                          <p className="mt-3 text-xs leading-5 text-app-muted">
                            This passphrase is not stored. The Google Drive file is encrypted with PBKDF2 and AES-GCM before upload.
                          </p>
                        </div>
                      </div>
                    )}

                    {settingsView === "devices" && (
                      <div className="flex flex-col gap-4 p-5 xl:hidden">
                        <LinkedDeviceQrScanner
                          sessionToken={sessionToken}
                          currentDeviceId={currentDeviceId}
                          currentDeviceName={currentDeviceName}
                          settingsInsetCardClass={settingsInsetCardClass}
                        />
                        <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
                          <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">Current device</p>
                          <div className="mt-4 space-y-3 text-sm text-app-muted">
                            <div className={settingsInsetCardClass}>Desktop session active</div>
                            <div className={settingsInsetCardClass}>
                              Notifications: <span className="text-app">{currentSettings.notificationsEnabled ? "Enabled" : "Disabled"}</span>
                            </div>
                            <div className={settingsInsetCardClass}>
                              Encryption keys: <span className="text-app">{encryptionReady ? "Ready" : "Pending"}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {settingsView === "connections" && (
                      <div className="p-5 xl:p-6">
                        <div className="mb-4 rounded-[1.35rem] border border-[var(--app-cyan)]/20 bg-[var(--app-cyan)]/10 px-4 py-3 text-sm text-[var(--app-cyan)] xl:hidden">
                          Use this screen to connect or refresh YouTube access for shared media sync from your phone.
                        </div>
                        <ConnectionsTab user={user} sessionToken={sessionToken} />
                      </div>
                    )}

                    {settingsView === "help" && (
                      <div className="flex flex-col gap-4 p-5">
                        <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
                          <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">Support</p>
                          <div className="mt-4 space-y-3 text-sm text-app-muted">
                            <div className={settingsInsetCardClass}>Use Privacy to control visibility, receipts, and encryption behavior.</div>
                            <div className={settingsInsetCardClass}>Use the Connections tab to manage your YouTube link if media sync stops working.</div>
                            <div className={settingsInsetCardClass}>If uploads fail locally, make sure the dev server was restarted after config changes.</div>
                          </div>
                        </div>
                        <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
                          <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">About</p>
                          <div className="mt-4 space-y-3 text-sm text-app-muted">
                            <div className={settingsInsetCardClass}>Experience: clean, modern messaging workspace</div>
                            <div className={settingsInsetCardClass}>Palette: #ffffff, #f5f5f5, and {user?.accentColor || getDefaultBrandColor()}</div>
                            <div className={settingsInsetCardClass}>Mode: web desktop shell</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {settingsView === "friends" && (
                      <div className="flex flex-col py-2">
                        {friends.length === 0 ? (
                          <div className="p-5 text-center text-sm text-app-muted">No connected friends yet.</div>
                        ) : (
                          friends.map((friend) => (
                            <div key={friend.id} className="flex items-center justify-between px-5 py-3 transition hover:bg-panel-soft">
                              <div className="flex items-center gap-3">
                                <Avatar user={friend} fallback={getDisplayName(friend)} />
                                <div className="flex flex-col">
                                  <span className="text-[16px] text-app">{getDisplayName(friend)}</span>
                                  <span className="text-[13px] text-app-muted">{friend.email}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => handleReportUser(friend)}
                                  className="inline-flex items-center gap-1.5 text-sm font-medium text-app-muted hover:text-app"
                                >
                                  <Flag className="h-4 w-4" />
                                  Report
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleRemoveFriend(friend.id)}
                                  className="text-sm font-medium text-[var(--app-accent)] hover:underline"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </aside>

                <main className="hidden min-h-0 flex-col items-center justify-center bg-app xl:flex">
                  <div className="text-center">
                    <BrandMark size="lg" className="mx-auto mb-8 opacity-40 grayscale" />
                    <h3 className="font-display text-3xl font-light text-app">Configuration</h3>
                    <p className="mt-4 max-w-md text-[15px] leading-relaxed text-app-muted">
                      Manage your profile, privacy, notifications, connections, and connected friends from the left panel.
                    </p>
                  </div>
                </main>
              </section>
  );
}
