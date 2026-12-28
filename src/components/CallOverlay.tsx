import React, { useEffect, useMemo, useRef, useState } from "react";
import { useAction, useMutation } from "../lib/supabaseBackend";
import toast from "react-hot-toast";
import { Captions, Mic, MicOff, MonitorUp, PhoneOff, RefreshCw, ShieldCheck, SmilePlus, Sparkles, Users2, Video, VideoOff, Volume2, VolumeX } from "lucide-react";
import { api } from "../lib/supabaseApi";
import { getRealtimeSocket, isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import type { CallSessionRecord, UserProfile } from "../lib/appTypes";
import type { BuiltInRingtoneId } from "../utils/soundPreferences";
import { cn } from "../utils/cn";
import { useThemeContext } from "../contexts/ThemeContext";
import { SoundManager } from "../utils/sounds";
import { getDisplayName } from "../utils/users";
import { getErrorMessage, retryAsync, type RetryStatus } from "../utils/reliability";
import { measureCallQuality, qualityLabel } from "../utils/callQuality";
import Avatar from "./Avatar";

type CallOverlayProps = {
  call: CallSessionRecord | null;
  chatId: string | null;
  sessionToken: string | null;
  currentUser: UserProfile;
  ringtoneTone?: BuiltInRingtoneId | "custom";
};

type IceServer = { urls: string | string[]; username?: string; credential?: string };
type CallTransportConfig = {
  iceServers: IceServer[];
  iceTransportPolicy: RTCIceTransportPolicy;
  sfuEnabled: boolean;
  sfuProvider: string | null;
  sfuJoinUrl: string | null;
};
type PipPosition = { x: number; y: number };
type CallSignalType = "offer" | "answer" | "iceCandidate" | "renegotiate" | "screenShare" | "reaction";
type ReactionBurst = { id: string; emoji: string; senderName?: string };
type RealtimeCallSignal = {
  id: string;
  callSessionId: string;
  chatId: string;
  senderId: string;
  targetUserId: string;
  signalType: CallSignalType;
  payload: string;
  createdAt: number;
};
type RealtimeCallPeer = {
  peerId: string;
  username?: string;
  isScreenSharing?: boolean;
};

const CALL_REACTIONS = ["\u{1F44D}", "\u{2764}\u{FE0F}", "\u{1F602}", "\u{1F62E}", "\u{1F44F}", "\u{1F525}"];
const CALL_LENSES = [
  { id: "none", label: "Natural", filter: "none" },
  { id: "beauty", label: "Beauty", filter: "saturate(1.12) brightness(1.05) contrast(1.03)" },
  { id: "warm", label: "Warm", filter: "saturate(1.18) contrast(1.06) hue-rotate(-6deg)" },
  { id: "blur", label: "Soft Blur", filter: "blur(1.2px) saturate(1.08)" },
  { id: "mono", label: "Mono", filter: "grayscale(1) contrast(1.12)" },
  { id: "glow", label: "Glow", filter: "saturate(1.24) contrast(1.08) brightness(1.05)" },
] as const;

const getMeteredFallbackIceServers = (): IceServer[] => [{ urls: "stun:stun.l.google.com:19302" }];
const formatDuration = (startedAt?: number | null) => {
  if (!startedAt) return "00:00";
  const elapsed = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const h = Math.floor(elapsed / 3600);
  const m = Math.floor((elapsed % 3600) / 60);
  const s = elapsed % 60;
  return h > 0
    ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

export default function CallOverlay({
  call,
  chatId,
  sessionToken,
  currentUser,
  ringtoneTone = "custom",
}: CallOverlayProps) {
  const { theme } = useThemeContext();
  const answerCall = useMutation(api.calls.answerCall);
  const endCall = useMutation(api.calls.endCall);
  const updateParticipantState = useMutation(api.calls.updateParticipantState);
  const syncMediaRoom = useMutation(api.calls.syncMediaRoom);
  const getCallTransportConfig = useAction(api.turn.getCallTransportConfig);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const callChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const callChannelReadyRef = useRef<Promise<void> | null>(null);
  const peerConnectionsRef = useRef<Record<string, RTCPeerConnection>>({});
  const remoteStreamsRef = useRef<Record<string, MediaStream>>({});
  const pendingIceCandidatesRef = useRef<Record<string, RTCIceCandidateInit[]>>({});
  const processedSignalsRef = useRef<Set<string>>(new Set());
  const knownCallPeersRef = useRef<Record<string, RealtimeCallPeer>>({});
  const iceServersRef = useRef<IceServer[]>(getMeteredFallbackIceServers());
  const iceTransportPolicyRef = useRef<RTCIceTransportPolicy>("all");
  const controlsTimeoutRef = useRef<number | null>(null);
  const pipDragRef = useRef<{ pointerId: number; startX: number; startY: number; initialX: number; initialY: number } | null>(null);

  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [screenSharingPeerIds, setScreenSharingPeerIds] = useState<Set<string>>(new Set());
  const [offerPeerQueue, setOfferPeerQueue] = useState<string[]>([]);
  const [realtimeSignals, setRealtimeSignals] = useState<RealtimeCallSignal[]>([]);
  const [micEnabled, setMicEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [showLensTray, setShowLensTray] = useState(false);
  const [showReactionTray, setShowReactionTray] = useState(false);
  const [activeLensId, setActiveLensId] = useState<(typeof CALL_LENSES)[number]["id"]>("none");
  const [reactionBursts, setReactionBursts] = useState<ReactionBurst[]>([]);
  const [speakerEnabled, setSpeakerEnabled] = useState(true);
  const [noiseCancellationEnabled] = useState(true);
  const [captionsEnabled, setCaptionsEnabled] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isLocalStreamReady, setIsLocalStreamReady] = useState(false);
  const [pipPosition, setPipPosition] = useState<PipPosition>({ x: 0, y: 0 });
  const [videoInputs, setVideoInputs] = useState<MediaDeviceInfo[]>([]);
  const [currentVideoDeviceId, setCurrentVideoDeviceId] = useState<string | null>(null);
  const [pinnedParticipantId, setPinnedParticipantId] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );
  const [mediaReadiness, setMediaReadiness] = useState<{
    status: "idle" | "requesting" | "ready" | "failed";
    error?: string;
  }>({ status: "idle" });
  const [signalStatus, setSignalStatus] = useState<{
    status: RetryStatus;
    attempt: number;
    error?: string;
  }>({ status: "idle", attempt: 0 });
  const [connectionStates, setConnectionStates] = useState<Record<string, RTCPeerConnectionState>>({});
  const [localQuality, setLocalQuality] = useState<CallSessionRecord["lastQuality"]>("unknown");
  const [transportConfig, setTransportConfig] = useState<CallTransportConfig | null>(null);
  const [, setTick] = useState(0);

  const otherParticipants = useMemo(
    () => (call?.participants ?? []).filter((participant) => participant.id !== currentUser.id),
    [call?.participants, currentUser.id]
  );
  const isLightTheme = theme === "light";
  const isIncoming = Boolean(call && call.status === "ringing" && call.startedBy !== currentUser.id);
  const isOutgoingRinging = Boolean(call && call.status === "ringing" && call.startedBy === currentUser.id);
  const endedLabel =
    call?.status === "ended" && call.endedReason === "missed"
      ? call.startedBy === currentUser.id ? "User unavailable" : "Missed call"
      : null;
  const activeLens = CALL_LENSES.find((lens) => lens.id === activeLensId) ?? CALL_LENSES[0];
  const pinnedParticipant = otherParticipants.find((p) => p.id === pinnedParticipantId) ?? otherParticipants[0] ?? null;
  const stageStream = pinnedParticipant ? remoteStreams[pinnedParticipant.id] : null;
  const statusLabel =
    endedLabel ??
    (isIncoming ? "Incoming call" : call?.status === "ringing" ? "Calling..." : call?.status === "active" ? "Connected" : "Call ended");
  const hasWeakConnection = Object.values(connectionStates).some((state) =>
    ["failed", "disconnected"].includes(state)
  );
  const displayedQuality = hasWeakConnection ? "reconnecting" : localQuality;
  const transportLabel =
    call?.connectionMode === "sfu"
      ? `SFU${call.sfuProvider ? ` via ${call.sfuProvider}` : ""}`
      : "Peer mesh";
  const hasTurnRelay = Boolean(
    transportConfig?.iceServers.some((server) =>
      (Array.isArray(server.urls) ? server.urls : [server.urls]).some((url) => url.startsWith("turn:"))
    )
  );
  const reliabilityLabel = !isOnline
    ? "Offline - reconnecting when network returns"
    : mediaReadiness.status === "requesting"
      ? "Preparing camera and microphone"
      : mediaReadiness.status === "failed"
        ? mediaReadiness.error || "Local media unavailable"
        : signalStatus.status === "retrying"
          ? `Retrying call signal, attempt ${signalStatus.attempt}`
          : hasWeakConnection
            ? "Connection interrupted - trying to recover"
            : displayedQuality === "poor"
              ? "Poor network quality"
              : displayedQuality === "fair"
                ? "Fair network quality"
            : null;

  const syncLocalPreview = (stream: MediaStream | null) => {
    if (localVideoRef.current) localVideoRef.current.srcObject = stream;
  };

  const ensureControlsVisible = () => {
    setControlsVisible(true);
    if (controlsTimeoutRef.current) window.clearTimeout(controlsTimeoutRef.current);
    if (call?.status === "active") {
      controlsTimeoutRef.current = window.setTimeout(() => setControlsVisible(false), 3200);
    }
  };

  const releaseLocalCallMedia = () => {
    screenStreamRef.current?.getTracks().forEach((track) => { track.stop(); track.enabled = false; });
    cameraStreamRef.current?.getTracks().forEach((track) => { track.stop(); track.enabled = false; });
    localStreamRef.current?.getTracks().forEach((track) => { track.stop(); track.enabled = false; });
    screenStreamRef.current = null;
    cameraStreamRef.current = null;
    localStreamRef.current = null;
    syncLocalPreview(null);
    setMicEnabled(false);
    setCameraEnabled(false);
    setIsScreenSharing(false);
    setShowLensTray(false);
    setShowReactionTray(false);
    setControlsVisible(true);
    setActiveLensId("none");
    setPinnedParticipantId(null);
    setLocalQuality("unknown");
    setMediaReadiness({ status: "idle" });
    remoteStreamsRef.current = {};
    knownCallPeersRef.current = {};
    setRemoteStreams({});
    setScreenSharingPeerIds(new Set());
    setOfferPeerQueue([]);
    if (controlsTimeoutRef.current) window.clearTimeout(controlsTimeoutRef.current);
  };

  const buildCameraConstraints = (mode: "voice" | "video", deviceId?: string | null) => ({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video:
      mode === "video"
        ? deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }
        : false,
  });

  const refreshMediaDevices = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices.filter((device) => device.kind === "videoinput");
      setVideoInputs(cameras);
      if (!currentVideoDeviceId && cameras[0]?.deviceId) setCurrentVideoDeviceId(cameras[0].deviceId);
    } catch {
      setVideoInputs([]);
    }
  };

  const replaceOutgoingVideoTrack = async (nextTrack: MediaStreamTrack | null) => {
    await Promise.all(Object.values(peerConnectionsRef.current).map(async (connection) => {
      const sender = connection.getSenders().find((entry) => entry.track?.kind === "video");
      if (sender) return sender.replaceTrack(nextTrack);
      if (nextTrack && localStreamRef.current) connection.addTrack(nextTrack, localStreamRef.current);
    }));
  };

  const restartCameraStream = async (deviceId?: string | null) => {
    if (!call || call.mode !== "video" || isScreenSharing) return;
    const stream = await navigator.mediaDevices.getUserMedia(buildCameraConstraints(call.mode, deviceId));
    const previousStream = cameraStreamRef.current;
    cameraStreamRef.current = stream;
    localStreamRef.current = stream;
    syncLocalPreview(stream);
    const audioTrack = stream.getAudioTracks()[0] ?? null;
    const videoTrack = stream.getVideoTracks()[0] ?? null;
    await Promise.all(Object.values(peerConnectionsRef.current).map(async (connection) => {
      const audioSender = connection.getSenders().find((sender) => sender.track?.kind === "audio");
      const videoSender = connection.getSenders().find((sender) => sender.track?.kind === "video");
      if (audioSender && audioTrack) await audioSender.replaceTrack(audioTrack);
      if (videoSender) await videoSender.replaceTrack(videoTrack);
      else if (videoTrack && localStreamRef.current) connection.addTrack(videoTrack, localStreamRef.current);
    }));
    previousStream?.getTracks().forEach((track) => track.stop());
    setMicEnabled(stream.getAudioTracks().some((track) => track.enabled));
    setCameraEnabled(stream.getVideoTracks().some((track) => track.enabled));
    if (deviceId) setCurrentVideoDeviceId(deviceId);
  };

  useEffect(() => {
    const updateOnlineState = () => setIsOnline(navigator.onLine);
    updateOnlineState();
    window.addEventListener("online", updateOnlineState);
    window.addEventListener("offline", updateOnlineState);
    return () => {
      window.removeEventListener("online", updateOnlineState);
      window.removeEventListener("offline", updateOnlineState);
    };
  }, []);

  useEffect(() => {
    if (!isIncoming) {
      SoundManager.stopAllCallSounds();
      return;
    }
    SoundManager.playCallIncomingLoopTone(ringtoneTone);
    return () => SoundManager.stopAllCallSounds();
  }, [isIncoming, ringtoneTone]);
  useEffect(() => {
    if (!isOutgoingRinging) { SoundManager.stopAllCallSounds(); return; }
    SoundManager.playCallOutgoingLoopTone(ringtoneTone);
    return () => SoundManager.stopAllCallSounds();
  }, [isOutgoingRinging, ringtoneTone]);
  useEffect(() => {
    let cancelled = false;
    const fallbackConfig: CallTransportConfig = {
      iceServers: getMeteredFallbackIceServers(),
      iceTransportPolicy: "all",
      sfuEnabled: false,
      sfuProvider: null,
      sfuJoinUrl: null,
    };
    const applyFallback = () => {
      if (cancelled) return;
      iceServersRef.current = fallbackConfig.iceServers;
      iceTransportPolicyRef.current = fallbackConfig.iceTransportPolicy;
      setTransportConfig(fallbackConfig);
    };
    if (!sessionToken) {
      applyFallback();
      return () => {
        cancelled = true;
      };
    }
    const loadIce = async () => {
      try {
        const config = (await getCallTransportConfig({ sessionToken })) as CallTransportConfig | null;
        if (!cancelled && config) {
          iceServersRef.current = config.iceServers.length > 0 ? config.iceServers : fallbackConfig.iceServers;
          iceTransportPolicyRef.current = config.iceTransportPolicy;
          setTransportConfig(config);
        } else if (!config) {
          applyFallback();
        }
      } catch {
        applyFallback();
      }
    };
    void loadIce();
    return () => {
      cancelled = true;
    };
  }, [getCallTransportConfig, sessionToken]);
  useEffect(() => {
    setRealtimeSignals([]);
    processedSignalsRef.current.clear();
    knownCallPeersRef.current = {};
    setOfferPeerQueue([]);
    setScreenSharingPeerIds(new Set());
    if (!call || !chatId) return;

    const acceptSignal = (candidate: unknown) => {
      const signal = candidate as Partial<RealtimeCallSignal>;
      if (
        !signal ||
        signal.callSessionId !== call.id ||
        signal.chatId !== chatId ||
        signal.senderId === currentUser.id ||
        signal.targetUserId !== currentUser.id ||
        typeof signal.payload !== "string" ||
        !signal.signalType
      ) {
        return;
      }
      setRealtimeSignals((current) =>
        current.some((entry) => entry.id === signal.id)
          ? current
          : [...current, signal as RealtimeCallSignal].slice(-120)
      );
    };
    const rememberPeer = (peer: RealtimeCallPeer) => {
      if (!peer.peerId || peer.peerId === currentUser.id) return;
      knownCallPeersRef.current[peer.peerId] = peer;
      if (peer.isScreenSharing) {
        setScreenSharingPeerIds((current) => new Set([...current, peer.peerId]));
      }
    };
    const enqueueOfferPeer = (peerId: string) => {
      if (!peerId || peerId === currentUser.id) return;
      setOfferPeerQueue((current) => current.includes(peerId) ? current : [...current, peerId]);
    };
    const handleRoomPeers = (payload?: { callSessionId?: string; peers?: RealtimeCallPeer[] }) => {
      if (payload?.callSessionId !== call.id) return;
      for (const peer of payload.peers ?? []) {
        rememberPeer(peer);
        enqueueOfferPeer(peer.peerId);
      }
    };
    const handlePeerJoined = (payload?: RealtimeCallPeer & { callSessionId?: string }) => {
      if (payload?.callSessionId !== call.id || !payload.peerId) return;
      rememberPeer(payload);
      if (isScreenSharing) {
        window.setTimeout(() => enqueueOfferPeer(payload.peerId), 500);
      }
    };
    const handlePeerLeft = (payload?: { callSessionId?: string; peerId?: string }) => {
      if (payload?.callSessionId !== call.id || !payload.peerId) return;
      const peerId = payload.peerId;
      peerConnectionsRef.current[peerId]?.close();
      delete peerConnectionsRef.current[peerId];
      delete pendingIceCandidatesRef.current[peerId];
      delete remoteStreamsRef.current[peerId];
      delete knownCallPeersRef.current[peerId];
      setConnectionStates((current) => {
        const next = { ...current };
        delete next[peerId];
        return next;
      });
      setRemoteStreams({ ...remoteStreamsRef.current });
      setScreenSharingPeerIds((current) => {
        const next = new Set(current);
        next.delete(peerId);
        return next;
      });
    };
    const handleRemoteScreenShareStarted = (payload?: { callSessionId?: string; peerId?: string }) => {
      if (payload?.callSessionId !== call.id || !payload.peerId) return;
      setScreenSharingPeerIds((current) => new Set([...current, payload.peerId as string]));
    };
    const handleRemoteScreenShareStopped = (payload?: { callSessionId?: string; peerId?: string }) => {
      if (payload?.callSessionId !== call.id || !payload.peerId) return;
      setScreenSharingPeerIds((current) => {
        const next = new Set(current);
        next.delete(payload.peerId as string);
        return next;
      });
    };

    if (isSupabaseConfigured) {
      const channel = supabase.channel(`call:${call.id}`, {
        config: { broadcast: { self: false } },
      });
      callChannelRef.current = channel;
      callChannelReadyRef.current = new Promise<void>((resolve, reject) => {
        let settled = false;
        const timeoutId = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          reject(new Error("Supabase call signaling timed out while connecting."));
        }, 10000);
        channel
          .on("broadcast", { event: "signal" }, ({ payload }) => acceptSignal(payload))
          .subscribe((status) => {
            if (status === "SUBSCRIBED") {
              if (settled) return;
              settled = true;
              window.clearTimeout(timeoutId);
              resolve();
            } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
              if (settled) return;
              settled = true;
              window.clearTimeout(timeoutId);
              reject(new Error(`Supabase call signaling ${status.toLowerCase().replace("_", " ")}.`));
            }
          });
      });
    }

    const socket = getRealtimeSocket(sessionToken);
    socket?.emit("convosphere:call:join", {
      callSessionId: call.id,
      chatId,
      displayName: getDisplayName(currentUser, "ConvoSphere user"),
      isScreenSharing,
    });
    socket?.on("convosphere:call:signal", acceptSignal);
    socket?.on("convosphere:call:room-peers", handleRoomPeers);
    socket?.on("convosphere:call:peer-joined", handlePeerJoined);
    socket?.on("convosphere:call:peer-left", handlePeerLeft);
    socket?.on("convosphere:call:screen-share-started", handleRemoteScreenShareStarted);
    socket?.on("convosphere:call:screen-share-stopped", handleRemoteScreenShareStopped);

    return () => {
      socket?.off("convosphere:call:signal", acceptSignal);
      socket?.off("convosphere:call:room-peers", handleRoomPeers);
      socket?.off("convosphere:call:peer-joined", handlePeerJoined);
      socket?.off("convosphere:call:peer-left", handlePeerLeft);
      socket?.off("convosphere:call:screen-share-started", handleRemoteScreenShareStarted);
      socket?.off("convosphere:call:screen-share-stopped", handleRemoteScreenShareStopped);
      socket?.emit("convosphere:call:leave", { callSessionId: call.id, chatId });
      if (callChannelRef.current) {
        void supabase.removeChannel(callChannelRef.current);
        callChannelRef.current = null;
        callChannelReadyRef.current = null;
      }
    };
  }, [call?.id, chatId, currentUser.id, sessionToken]);
  useEffect(() => {
    if (!call) return;
    let cancelled = false;
    const setup = async () => {
      if (localStreamRef.current) {
        if (!cancelled) setIsLocalStreamReady(true);
        return;
      }
      setMediaReadiness({ status: "requesting" });
      try {
        const stream = await navigator.mediaDevices.getUserMedia(buildCameraConstraints(call.mode, currentVideoDeviceId));
        if (cancelled) { stream.getTracks().forEach((track) => track.stop()); return; }
        cameraStreamRef.current = stream;
        localStreamRef.current = stream;
        syncLocalPreview(stream);
        setMicEnabled(stream.getAudioTracks().some((track) => track.enabled));
        setCameraEnabled(stream.getVideoTracks().length > 0 ? stream.getVideoTracks().some((track) => track.enabled) : false);
        const detectedDeviceId = stream.getVideoTracks()[0]?.getSettings().deviceId;
        if (detectedDeviceId) setCurrentVideoDeviceId(detectedDeviceId);
        await refreshMediaDevices();
        setMediaReadiness({ status: "ready" });
      } catch (err) {
        console.warn("Failed to acquire local media, proceeding without it", err);
        setMediaReadiness({
          status: "failed",
          error: getErrorMessage(err, "Camera or microphone unavailable; call can continue without local media."),
        });
      } finally {
        if (!cancelled) setIsLocalStreamReady(true);
      }
    };
    void setup();
    return () => { cancelled = true; };
  }, [call]);
  useEffect(() => {
    if (!call) return;
    void refreshMediaDevices();
    navigator.mediaDevices.ondevicechange = () => void refreshMediaDevices();
    return () => { navigator.mediaDevices.ondevicechange = null; };
  }, [call]);
  useEffect(() => () => {
    SoundManager.stopAllCallSounds();
    Object.values(peerConnectionsRef.current).forEach((connection) => connection.close());
    releaseLocalCallMedia();
  }, []);
  useEffect(() => {
    if (call?.status !== "ended") return;
    SoundManager.stopAllCallSounds();
    Object.values(peerConnectionsRef.current).forEach((connection) => connection.close());
    peerConnectionsRef.current = {};
    pendingIceCandidatesRef.current = {};
    remoteStreamsRef.current = {};
    knownCallPeersRef.current = {};
    setRemoteStreams({});
    setScreenSharingPeerIds(new Set());
    releaseLocalCallMedia();
  }, [call?.status]);
  useEffect(() => {
    if (!call?.status || call.status !== "active") return;
    let interval: number | null = null;
    const startTicker = () => {
      if (document.visibilityState === "visible" && interval === null) {
        interval = window.setInterval(() => setTick((value) => value + 1), 1000);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        setTick((value) => value + 1);
        startTicker();
      } else if (interval !== null) {
        window.clearInterval(interval);
        interval = null;
      }
    };
    startTicker();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      if (interval !== null) window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [call?.status]);
  useEffect(() => {
    if (!call || call.status !== "active") return;
    let cancelled = false;
    const qualityScore: Record<CallSessionRecord["lastQuality"], number> = {
      unknown: 0,
      good: 1,
      fair: 2,
      poor: 3,
      reconnecting: 4,
    };
    const sampleQuality = async () => {
      const connections = Object.values(peerConnectionsRef.current).filter(
        (connection) => connection.connectionState !== "closed"
      );
      if (connections.length === 0) {
        setLocalQuality("unknown");
        syncParticipantState("joining", { quality: "unknown" });
        return;
      }

      const snapshots = await Promise.allSettled(connections.map((connection) => measureCallQuality(connection)));
      const fulfilled = snapshots
        .filter((result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof measureCallQuality>>> => result.status === "fulfilled")
        .map((result) => result.value);
      if (cancelled || fulfilled.length === 0) return;
      const weakest = fulfilled.reduce((current, next) =>
        qualityScore[next.quality] > qualityScore[current.quality] ? next : current
      );
      const hasRecoveringPeer = connections.some((connection) =>
        ["disconnected", "failed"].includes(connection.connectionState)
      );
      const quality = hasRecoveringPeer ? "reconnecting" : weakest.quality;
      setLocalQuality(quality);
      syncParticipantState(quality === "reconnecting" ? "reconnecting" : "connected", {
        ...weakest,
        quality,
      });
    };
    void sampleQuality();
    let interval: number | null = null;
    const startSampling = () => {
      if (document.visibilityState === "visible" && interval === null) {
        interval = window.setInterval(() => void sampleQuality(), 5000);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void sampleQuality();
        startSampling();
      } else if (interval !== null) {
        window.clearInterval(interval);
        interval = null;
      }
    };
    startSampling();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      cancelled = true;
      if (interval !== null) window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [call?.id, call?.status, cameraEnabled, micEnabled, isScreenSharing]);
  useEffect(() => {
    if (pinnedParticipantId && !otherParticipants.some((participant) => participant.id === pinnedParticipantId)) {
      setPinnedParticipantId(otherParticipants[0]?.id ?? null);
    }
  }, [otherParticipants, pinnedParticipantId]);

  const sendCallSignalWithRetry = async (payload: {
    sessionToken: string;
    callSessionId: never;
    targetUserId: never;
    signalType: CallSignalType;
    payload: string;
  }) => {
    setSignalStatus({ status: "running", attempt: 1 });
    const signal: RealtimeCallSignal = {
      id: `${currentUser.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      callSessionId: payload.callSessionId as string,
      chatId: chatId ?? call?.chatId ?? "",
      senderId: currentUser.id,
      targetUserId: payload.targetUserId as string,
      signalType: payload.signalType,
      payload: payload.payload,
      createdAt: Date.now(),
    };
    await retryAsync(
      async () => {
        const socket = getRealtimeSocket(payload.sessionToken);
        if (socket?.connected) {
          socket.emit("convosphere:call:signal", signal);
          return;
        }
        const channel = callChannelRef.current;
        if (channel) {
          if (callChannelReadyRef.current) {
            await callChannelReadyRef.current;
          }
          const result = await channel.send({
            type: "broadcast",
            event: "signal",
            payload: signal,
          });
          if (result !== "ok") {
            throw new Error("Supabase call signal was not acknowledged.");
          }
          return;
        }
        if (socket) return;
        throw new Error("Realtime signaling is not configured. Set VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY or VITE_SOCKET_IO_URL.");
      },
      {
        onRetry: (attempt, error) =>
          setSignalStatus({
            status: "retrying",
            attempt,
            error: getErrorMessage(error, "Retrying call signal."),
          }),
      }
    );
    setSignalStatus({ status: "succeeded", attempt: 1 });
  };

  const syncParticipantState = (
    status: "joining" | "connected" | "reconnecting" | "left",
    metrics?: {
      quality?: CallSessionRecord["lastQuality"];
      rttMs?: number | null;
      jitterMs?: number | null;
      packetLoss?: number | null;
      audioLevel?: number | null;
      networkType?: string | null;
    }
  ) => {
    if (!sessionToken || !call) return;
    void updateParticipantState({
      sessionToken,
      callSessionId: call.id as never,
      status,
      quality: metrics?.quality,
      rttMs: metrics?.rttMs ?? undefined,
      jitterMs: metrics?.jitterMs ?? undefined,
      packetLoss: metrics?.packetLoss ?? undefined,
      audioLevel: metrics?.audioLevel ?? undefined,
      networkType: metrics?.networkType ?? undefined,
      audioEnabled: micEnabled,
      videoEnabled: call.mode === "video" ? cameraEnabled || isScreenSharing : false,
    } as never).catch((error: unknown) => {
      console.warn("Could not sync call participant state", error);
    });
  };

  const restartPeerConnectionIce = async (participantId: string, connection: RTCPeerConnection) => {
    if (!call || !sessionToken || connection.signalingState === "closed") return;
    syncParticipantState("reconnecting", { quality: "reconnecting" });
    try {
      connection.restartIce();
      if (connection.signalingState !== "stable") return;
      const offer = await connection.createOffer({ iceRestart: true });
      await connection.setLocalDescription(offer);
      await sendCallSignalWithRetry({
        sessionToken,
        callSessionId: call.id as never,
        targetUserId: participantId as never,
        signalType: "renegotiate",
        payload: JSON.stringify(offer),
      });
    } catch (error) {
      setSignalStatus({
        status: "failed",
        attempt: signalStatus.attempt || 1,
        error: getErrorMessage(error, "Could not restart call connection."),
      });
    }
  };

  const addOrQueueIceCandidate = async (participantId: string, connection: RTCPeerConnection, candidate: RTCIceCandidateInit) => {
    if (connection.remoteDescription) {
      await connection.addIceCandidate(candidate);
      return;
    }
    const queue = pendingIceCandidatesRef.current[participantId] ?? [];
    queue.push(candidate);
    pendingIceCandidatesRef.current[participantId] = queue;
  };

  const flushPendingIceCandidates = async (participantId: string, connection: RTCPeerConnection) => {
    const queue = pendingIceCandidatesRef.current[participantId] ?? [];
    if (queue.length === 0 || !connection.remoteDescription) return;
    pendingIceCandidatesRef.current[participantId] = [];
    await Promise.all(queue.map((candidate) => connection.addIceCandidate(candidate)));
  };

  const ensureConnection = async (participantId: string) => {
    const existing = peerConnectionsRef.current[participantId];
    if (existing) return existing;
    const connection = new RTCPeerConnection({
      iceServers: iceServersRef.current,
      iceTransportPolicy: iceTransportPolicyRef.current,
    });
    peerConnectionsRef.current[participantId] = connection;
    localStreamRef.current?.getTracks().forEach((track) => connection.addTrack(track, localStreamRef.current as MediaStream));
    connection.onicecandidate = (event) => {
      if (!event.candidate || !sessionToken || !call) return;
      void sendCallSignalWithRetry({
        sessionToken,
        callSessionId: call.id as never,
        targetUserId: participantId as never,
        signalType: "iceCandidate",
        payload: JSON.stringify(event.candidate),
      });
    };
    connection.onconnectionstatechange = () => {
      const state = connection.connectionState;
      setConnectionStates((current) => ({ ...current, [participantId]: state }));
      if (state === "connected") {
        syncParticipantState("connected", { quality: localQuality === "unknown" ? "good" : localQuality });
      }
      if (state === "failed" || state === "disconnected") {
        void restartPeerConnectionIce(participantId, connection);
      }
    };
    connection.oniceconnectionstatechange = () => {
      const state = connection.iceConnectionState;
      if (state === "disconnected" || state === "failed") {
        setConnectionStates((current) => ({ ...current, [participantId]: "disconnected" }));
        void restartPeerConnectionIce(participantId, connection);
      }
      if (state === "connected" || state === "completed") {
        syncParticipantState("connected", { quality: localQuality === "unknown" ? "good" : localQuality });
      }
    };
    connection.ontrack = (event) => {
      const [stream] = event.streams;
      if (!stream) return;
      remoteStreamsRef.current[participantId] = stream;
      setRemoteStreams({ ...remoteStreamsRef.current });
    };
    return connection;
  };

  const createAndSendOffer = async (participantId: string, iceRestart = false) => {
    if (!call || !sessionToken || !isLocalStreamReady) return;
    const connection = await ensureConnection(participantId);
    if (connection.signalingState !== "stable") return;
    const offer = await connection.createOffer(iceRestart ? { iceRestart: true } : undefined);
    await connection.setLocalDescription(offer);
    await sendCallSignalWithRetry({
      sessionToken,
      callSessionId: call.id as never,
      targetUserId: participantId as never,
      signalType: iceRestart ? "renegotiate" : "offer",
      payload: JSON.stringify(connection.localDescription ?? offer),
    });
  };

  useEffect(() => {
    if (!call || call.status !== "active" || !sessionToken || !isLocalStreamReady || offerPeerQueue.length === 0) return;
    const queuedPeers = [...offerPeerQueue];
    setOfferPeerQueue([]);
    for (const peerId of queuedPeers) {
      void createAndSendOffer(peerId);
    }
  }, [call?.id, call?.status, isLocalStreamReady, offerPeerQueue, sessionToken]);

  useEffect(() => {
    if (!call || call.status !== "active" || !sessionToken || call.startedBy !== currentUser.id || !isLocalStreamReady) return;
    const createOffers = async () => {
      for (const participant of otherParticipants) {
        await createAndSendOffer(participant.id);
      }
    };
    void createOffers();
  }, [call, currentUser.id, isLocalStreamReady, otherParticipants, sessionToken]);
  useEffect(() => {
    if (!call || !sessionToken || !isLocalStreamReady) return;
    const processSignals = async () => {
      for (const signal of realtimeSignals) {
        if (processedSignalsRef.current.has(signal.id)) continue;
        processedSignalsRef.current.add(signal.id);
        const connection = await ensureConnection(signal.senderId);
        try {
          if (signal.signalType === "offer" || signal.signalType === "renegotiate") {
            await connection.setRemoteDescription(JSON.parse(signal.payload));
            await flushPendingIceCandidates(signal.senderId, connection);
            const answer = await connection.createAnswer();
            await connection.setLocalDescription(answer);
            await sendCallSignalWithRetry({
              sessionToken,
              callSessionId: call.id as never,
              targetUserId: signal.senderId as never,
              signalType: "answer",
              payload: JSON.stringify(answer),
            });
          }
          if (signal.signalType === "answer") {
            await connection.setRemoteDescription(JSON.parse(signal.payload));
            await flushPendingIceCandidates(signal.senderId, connection);
            SoundManager.playCallConnected();
          }
          if (signal.signalType === "iceCandidate") {
            await addOrQueueIceCandidate(signal.senderId, connection, JSON.parse(signal.payload));
          }
          if (signal.signalType === "reaction") {
            const payload = JSON.parse(signal.payload) as { emoji?: string };
            const sender = otherParticipants.find((participant) => participant.id === signal.senderId);
            if (payload.emoji && CALL_REACTIONS.includes(payload.emoji)) {
              triggerCallReaction(payload.emoji, false, getDisplayName(sender, "Someone"));
            }
          }
        } catch (error) {
          console.warn("Could not process call signal", error);
          setSignalStatus({
            status: "failed",
            attempt: signalStatus.attempt || 1,
            error: getErrorMessage(error, "Could not process call signal."),
          });
        }
      }
    };
    void processSignals();
  }, [call, realtimeSignals, sessionToken, isLocalStreamReady]);

  if (!call) return null;

  const handleAccept = async () => {
    if (!sessionToken) return;
    await retryAsync(
      () => answerCall({ sessionToken, callSessionId: call.id as never }),
      {
        onRetry: (attempt, error) =>
          setSignalStatus({
            status: "retrying",
            attempt,
            error: getErrorMessage(error, "Retrying call answer."),
          }),
      }
    );
    SoundManager.playCallConnected();
    syncParticipantState("connected", { quality: "good" });
    ensureControlsVisible();
  };
  const handleEnd = async () => {
    if (!sessionToken) return;
    syncParticipantState("left", { quality: "unknown" });
    releaseLocalCallMedia();
    await retryAsync(
      () => endCall({ sessionToken, callSessionId: call.id as never }),
      {
        onRetry: (attempt, error) =>
          setSignalStatus({
            status: "retrying",
            attempt,
            error: getErrorMessage(error, "Retrying call end."),
          }),
      }
    );
    SoundManager.playCallDisconnected();
  };
  const toggleMic = () => {
    const next = !micEnabled;
    setMicEnabled(next);
    localStreamRef.current?.getAudioTracks().forEach((track) => { track.enabled = next; });
  };
  const toggleCamera = () => {
    const next = !cameraEnabled;
    setCameraEnabled(next);
    localStreamRef.current?.getVideoTracks().forEach((track) => { track.enabled = next; });
  };
  const stopScreenShare = async () => {
    screenStreamRef.current?.getTracks().forEach((track) => track.stop());
    screenStreamRef.current = null;
    setIsScreenSharing(false);
    const cameraTrack = cameraStreamRef.current?.getVideoTracks()[0] ?? null;
    await replaceOutgoingVideoTrack(cameraTrack);
    if (cameraStreamRef.current) {
      localStreamRef.current = cameraStreamRef.current;
      syncLocalPreview(cameraStreamRef.current);
      setCameraEnabled(Boolean(cameraTrack?.enabled));
      setMicEnabled(cameraStreamRef.current.getAudioTracks().some((track) => track.enabled));
    }
    if (sessionToken && chatId) {
      getRealtimeSocket(sessionToken)?.emit("convosphere:call:screen-share-stopped", {
        callSessionId: call.id,
        chatId,
      });
      void retryAsync(() =>
        syncMediaRoom({
          sessionToken,
          chatId: chatId as never,
          currentMediaUrl: "screen://stopped",
          mediaType: "screenShare",
          playbackState: "paused",
          timestamp: 0,
        } as never)
      );
    }
    for (const participant of otherParticipants) {
      void createAndSendOffer(participant.id);
    }
  };
  const startScreenShare = async () => {
    if (call.mode !== "video") return toast.error("Screen sharing is available during video calls.");
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const [screenTrack] = stream.getVideoTracks();
      if (!screenTrack) return toast.error("No screen track was available.");
      const combinedStream = new MediaStream();
      combinedStream.addTrack(screenTrack);
      const micTrack = cameraStreamRef.current?.getAudioTracks()[0];
      if (micTrack) combinedStream.addTrack(micTrack);
      screenStreamRef.current?.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = stream;
      localStreamRef.current = combinedStream;
      syncLocalPreview(combinedStream);
      await replaceOutgoingVideoTrack(screenTrack);
      setIsScreenSharing(true);
      setCameraEnabled(true);
      screenTrack.onended = () => void stopScreenShare();
      if (sessionToken && chatId) {
        getRealtimeSocket(sessionToken)?.emit("convosphere:call:screen-share-started", {
          callSessionId: call.id,
          chatId,
        });
        await retryAsync(() =>
          syncMediaRoom({
            sessionToken,
            chatId: chatId as never,
            currentMediaUrl: "screen://live",
            mediaType: "screenShare",
            playbackState: "playing",
            timestamp: 0,
          } as never)
        );
      }
      for (const participant of otherParticipants) {
        void createAndSendOffer(participant.id);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Screen sharing was cancelled.");
    }
  };
  const handleSwitchCamera = async () => {
    if (call.mode !== "video") return;
    if (videoInputs.length < 2) return toast("Only one camera is available on this device.");
    const currentIndex = videoInputs.findIndex((device) => device.deviceId === currentVideoDeviceId);
    const nextDevice = videoInputs[(currentIndex + 1) % videoInputs.length] ?? videoInputs[0];
    try {
      await restartCameraStream(nextDevice.deviceId);
      toast.success(`Switched to ${nextDevice.label || "next camera"}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not switch cameras.");
    }
  };
  const triggerCallReaction = (emoji: string, broadcast = true, senderName?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setReactionBursts((current) => [...current, { id, emoji, senderName }]);
    SoundManager.playEmojiReaction();
    window.setTimeout(() => setReactionBursts((current) => current.filter((burst) => burst.id !== id)), 1800);
    if (!broadcast || !sessionToken || !call) return;
    for (const participant of otherParticipants) {
      void sendCallSignalWithRetry({
        sessionToken,
        callSessionId: call.id as never,
        targetUserId: participant.id as never,
        signalType: "reaction",
        payload: JSON.stringify({ emoji, sentAt: Date.now() }),
      });
    }
  };
  const handlePipPointerDown: React.PointerEventHandler<HTMLButtonElement> = (event) => {
    if (window.innerWidth >= 768) return;
    pipDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      initialX: pipPosition.x,
      initialY: pipPosition.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handlePipPointerMove: React.PointerEventHandler<HTMLButtonElement> = (event) => {
    const drag = pipDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setPipPosition({
      x: Math.max(-36, Math.min(36, drag.initialX + event.clientX - drag.startX)),
      y: Math.max(-44, Math.min(44, drag.initialY + event.clientY - drag.startY)),
    });
  };
  const handlePipPointerUp: React.PointerEventHandler<HTMLButtonElement> = (event) => {
    if (pipDragRef.current?.pointerId === event.pointerId) pipDragRef.current = null;
  };

  return (
    <div
      className={cn(
        "convo-call-overlay fixed inset-0 z-[70] overflow-hidden",
        isLightTheme
          ? "bg-[radial-gradient(circle_at_top,rgba(225,29,72,0.12),transparent_25%),radial-gradient(circle_at_bottom_right,rgba(6,182,212,0.14),transparent_24%),linear-gradient(180deg,#ffffff_0%,#f5f5f5_55%,#ffffff_100%)]"
          : "bg-[radial-gradient(circle_at_top,rgb(var(--app-accent-rgb)/0.16),transparent_25%),radial-gradient(circle_at_bottom_right,rgb(var(--app-cyan-rgb)/0.12),transparent_24%),linear-gradient(180deg,#050505_0%,#0f172a_55%,#050505_100%)]"
      )}
    >
      <div
        className="relative flex h-full flex-col px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] md:px-6 md:pb-6 md:pt-5"
        onMouseMove={ensureControlsVisible}
        onClick={() => call.status === "active" && setControlsVisible((current) => !current)}
      >
        <div className="pointer-events-none absolute inset-0">
          <div className={cn("absolute left-[-12%] top-[-10%] h-64 w-64 rounded-full", "bg-[rgba(225,29,72,0.10)]")} />
          <div className={cn("absolute bottom-[-10%] right-[-10%] h-72 w-72 rounded-full", "bg-[rgba(6,182,212,0.12)]")} />
        </div>
        <div className={cn("relative z-10 mx-auto flex w-full max-w-7xl items-start justify-between gap-3 transition-[transform,opacity] duration-300", controlsVisible ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0")}>
          <div className="max-w-full px-1 py-1 md:px-2">
            <div className={cn("flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] md:text-[11px] md:tracking-[0.22em]", "text-app-muted")}>
              <span className={cn("rounded-full px-2.5 py-1", "border border-app bg-[var(--app-panel)] text-app")}>Secure Session</span>
              <span className={cn("inline-flex items-center gap-1.5", "text-app-muted")}>
                <ShieldCheck className={cn("h-3.5 w-3.5", "text-[var(--app-cyan)]")} />
                End-to-end encrypted
              </span>
              <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-app bg-[var(--app-panel)] px-2.5 py-1", "text-app-muted")}>
                <Users2 className="h-3.5 w-3.5 text-[var(--app-cyan)]" />
                {otherParticipants.length + 1}/{call.maxParticipants} - {transportLabel}
              </span>
              <span className={cn("rounded-full border px-2.5 py-1", displayedQuality === "poor" || displayedQuality === "reconnecting" ? "border-[var(--app-accent)]/20 bg-[var(--app-accent)]/10 text-[var(--app-accent)]" : displayedQuality === "fair" ? "border-accent/50 bg-accent text-accent-foreground" : "border-primary/40 bg-primary/15 text-primary")}>
                {qualityLabel(displayedQuality)} quality - {hasTurnRelay ? "TURN ready" : "STUN only"}
              </span>
              {reliabilityLabel ? (
                <span className="rounded-full border border-[var(--app-accent)]/20 bg-[var(--app-accent)]/10 px-2.5 py-1 text-[var(--app-accent)]">
                  {reliabilityLabel}
                </span>
              ) : (
                <span className="rounded-full border border-primary/40 bg-primary/15 px-2.5 py-1 text-primary">
                  Stable
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="relative z-10 mx-auto mt-3 flex w-full max-w-7xl flex-1 overflow-hidden md:mt-4">
          <div className={cn("relative flex min-h-0 flex-1 overflow-hidden rounded-[28px] md:rounded-[32px]", "border border-app bg-[var(--app-panel)] shadow-[0_30px_80px_rgba(6,182,212,0.12),0_0_40px_rgba(225,29,72,0.06)]")}>
            {call.mode === "video" ? (
              isScreenSharing ? (
                <video
                  autoPlay
                  muted
                  playsInline
                  ref={(element) => {
                    if (element && localStreamRef.current) element.srcObject = localStreamRef.current;
                  }}
                  className="h-full w-full object-cover"
                />
              ) : stageStream ? (
                <video
                  autoPlay
                  playsInline
                  muted={!speakerEnabled}
                  ref={(element) => { if (element) element.srcObject = stageStream; }}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className={cn("flex h-full w-full flex-col items-center justify-center px-5 text-center md:px-6", "bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.12),transparent_28%),linear-gradient(180deg,#ffffff,#f5f5f5)]")}>
                  <Avatar user={pinnedParticipant || undefined} fallback={getDisplayName(pinnedParticipant, "In call")} size="xl" />
                  <h3 className={cn("mt-4 font-display text-xl font-semibold md:mt-5 md:text-2xl", "text-app")}>{getDisplayName(pinnedParticipant, "Waiting for video")}</h3>
                  <p className={cn("mt-2 max-w-md text-xs leading-6 md:text-sm", "text-app-muted")}>Video will appear here as soon as the stream is available.</p>
                </div>
              )
            ) : (
              <div className={cn("flex h-full w-full flex-col items-center justify-center px-5 text-center md:px-6", "bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.12),transparent_24%),linear-gradient(180deg,#ffffff,#f5f5f5)]")}>
                <Avatar user={otherParticipants[0] || undefined} fallback={getDisplayName(otherParticipants[0], "Voice call")} size="xl" />
                <h3 className={cn("mt-4 font-display text-2xl font-semibold md:mt-5 md:text-3xl", "text-app")}>{getDisplayName(otherParticipants[0], "Voice call")}</h3>
                <p className={cn("mt-2 text-sm", "text-app-muted")}>{statusLabel}</p>
                {call.status === "active" ? <p className={cn("mt-2 rounded-full px-4 py-2 text-xs md:text-sm", "border border-app bg-[var(--app-panel)] text-app-muted")}>{formatDuration(call.startedAt)}</p> : null}
                {stageStream && (
                  <audio
                    autoPlay
                    muted={!speakerEnabled}
                    ref={(element) => { if (element) element.srcObject = stageStream; }}
                    className="hidden"
                  />
                )}
              </div>
            )}

            <div className={cn("pointer-events-none absolute inset-x-0 top-0 h-24 md:h-32", "bg-gradient-to-b from-white/90 via-white/45 to-transparent")} />
            <div className={cn("pointer-events-none absolute inset-x-0 bottom-0 h-32 md:h-40", "bg-gradient-to-t from-white/92 via-white/40 to-transparent")} />
            <div className="absolute left-3 top-3 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-2 md:left-4 md:top-4">
              <span className={cn("rounded-full px-3 py-1 text-[10px] uppercase tracking-[0.16em] md:text-[11px] md:tracking-[0.18em]", "border border-app bg-[var(--app-panel)] text-app")}>
                {isScreenSharing ? "Screen sharing" : call.mode === "video" ? "Video call" : "Voice call"}
              </span>
              {noiseCancellationEnabled ? <span className={cn("rounded-full px-3 py-1 text-[10px] uppercase tracking-[0.16em] md:text-[11px] md:tracking-[0.18em]", "border border-primary/40 bg-primary/15 text-primary")}>AI noise cancellation</span> : null}
              {captionsEnabled ? <span className={cn("rounded-full px-3 py-1 text-[10px] uppercase tracking-[0.16em] md:text-[11px] md:tracking-[0.18em]", "border border-primary/40 bg-primary/15 text-primary")}>Live captions</span> : null}
            </div>

            {otherParticipants.length > 0 ? (
              <div className="absolute right-3 top-16 flex max-h-[calc(100%-12rem)] w-28 flex-col gap-2 overflow-y-auto md:right-4 md:top-20 md:w-36">
                {otherParticipants.map((participant) => {
                  const stream = remoteStreams[participant.id] ?? null;
                  const isPinned = pinnedParticipant?.id === participant.id;
                  const status = participant.callParticipantStatus ?? "ringing";
                  const isParticipantScreenSharing = screenSharingPeerIds.has(participant.id);
                  return (
                    <button
                      key={participant.id}
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setPinnedParticipantId(participant.id);
                      }}
                      className={cn(
                        "relative overflow-hidden border text-left shadow-[0_12px_36px_rgba(15,23,42,0.16)] transition",
                        isPinned ? "border-[var(--app-cyan)] bg-[var(--app-panel)]" : "border-app bg-[var(--app-panel)] hover:bg-panel-soft"
                      )}
                    >
                      <div className="relative aspect-video bg-[var(--app-bg)]">
                        {call.mode === "video" && stream ? (
                          <video
                            autoPlay
                            muted
                            playsInline
                            ref={(element) => { if (element) element.srcObject = stream; }}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <Avatar user={participant} fallback={getDisplayName(participant, "In call")} size="sm" />
                          </div>
                        )}
                        {participant.callAudioEnabled === false ? (
                          <span className="absolute left-1.5 top-1.5 rounded-full bg-background/85 p-1 text-foreground">
                            <MicOff className="h-3 w-3" />
                          </span>
                        ) : null}
                        {isParticipantScreenSharing ? (
                          <span className="absolute right-1.5 top-1.5 rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-primary-foreground">
                            Screen
                          </span>
                        ) : null}
                      </div>
                      <div className="px-2 py-1.5">
                        <p className="truncate text-xs font-medium text-app">{getDisplayName(participant, "Participant")}</p>
                        <p className="truncate text-[10px] uppercase tracking-[0.12em] text-app-muted">
                          {isParticipantScreenSharing ? "sharing screen" : status}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {Object.entries(remoteStreams)
              .filter(([participantId]) => participantId !== pinnedParticipant?.id)
              .map(([participantId, stream]) => (
                <audio
                  key={participantId}
                  autoPlay
                  muted={!speakerEnabled}
                  ref={(element) => { if (element) element.srcObject = stream; }}
                  className="hidden"
                />
              ))}

            {call.mode === "video" ? (
              <button
                type="button"
                onPointerDown={handlePipPointerDown}
                onPointerMove={handlePipPointerMove}
                onPointerUp={handlePipPointerUp}
                onPointerCancel={handlePipPointerUp}
                onClick={(event) => event.stopPropagation()}
                className={cn("absolute bottom-[5.75rem] right-3 overflow-hidden rounded-[22px] md:bottom-8 md:right-8 md:rounded-[26px]", "border border-app bg-[var(--app-panel)] shadow-[0_18px_48px_rgba(6,182,212,0.14)]")}
                style={{ transform: `translate(${pipPosition.x}px, ${pipPosition.y}px)` }}
                aria-label="Your local preview"
              >
                <div className="relative h-28 w-20 bg-[var(--app-bg)] md:h-44 md:w-32">
                  <video ref={localVideoRef} autoPlay muted playsInline className={cn("h-full w-full object-cover", !isScreenSharing && "scale-x-[-1]")} style={{ filter: activeLens.filter }} />
                  {!cameraEnabled && !isScreenSharing ? <div className="absolute inset-0 flex items-center justify-center bg-[var(--app-bg)]/70"><VideoOff className="h-8 w-8 text-foreground" /></div> : null}
                  <div className={cn("absolute inset-x-0 bottom-0 px-3 pb-2 pt-6 text-left", "bg-gradient-to-t from-white/92 to-transparent")}>
                    <p className={cn("text-xs font-medium", "text-app")}>You</p>
                    <p className={cn("text-[11px]", "text-app-muted")}>{isScreenSharing ? "Sharing screen" : "Live preview"}</p>
                  </div>
                </div>
              </button>
            ) : null}
          </div>

        </div>

        {showLensTray && call.status !== "ended" ? (
          <div className="relative z-10 mx-auto mt-3 flex w-full max-w-5xl flex-wrap items-center justify-center gap-2 px-1 md:mt-4">
            {CALL_LENSES.map((lens) => (
              <button key={lens.id} type="button" onClick={(event) => { event.stopPropagation(); setActiveLensId(lens.id); SoundManager.playUIClick(); }} className={cn("rounded-full border px-4 py-2 text-xs uppercase tracking-[0.18em] transition", activeLensId === lens.id ? ("border-[var(--app-cyan)]/30 bg-[var(--app-cyan)]/10 text-[var(--app-cyan)]") : "border-app bg-[var(--app-panel)] text-app-muted hover:bg-panel-soft")}>
                {lens.label}
              </button>
            ))}
          </div>
        ) : null}
        {showReactionTray && call.status !== "ended" ? (
          <div className="relative z-10 mx-auto mt-3 flex w-full max-w-4xl flex-wrap items-center justify-center gap-2 px-1 md:mt-4">
            {CALL_REACTIONS.map((emoji) => (
              <button key={emoji} type="button" onClick={(event) => { event.stopPropagation(); triggerCallReaction(emoji); }} className={cn("rounded-full px-4 py-2 text-2xl transition", "border border-app bg-[var(--app-panel)] hover:bg-panel-soft")}>{emoji}</button>
            ))}
          </div>
        ) : null}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {reactionBursts.map((burst, index) => (
            <div key={burst.id} className="absolute bottom-28 text-4xl opacity-90 animate-[float-up_1.8s_ease-out_forwards]" style={{ left: `${18 + (index % 5) * 14}%` }}>{burst.emoji}</div>
          ))}
        </div>

        <div className={cn("relative z-10 mx-auto mt-3 w-full max-w-6xl transition-[transform,opacity] duration-300 md:mt-4", controlsVisible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0")} onClick={(event) => event.stopPropagation()}>
          {call.status === "ended" ? (
            <div className={cn("mx-auto flex w-fit items-center gap-3 rounded-full px-6 py-4 text-sm font-semibold", "border border-app bg-[var(--app-panel)] text-app")}>
              <PhoneOff className="h-5 w-5 text-[var(--app-accent-strong)]" />
              {endedLabel ?? "Call ended"}
            </div>
          ) : isIncoming && call.status === "ringing" ? (
            <div className={cn("mx-auto flex w-fit flex-wrap items-center justify-center gap-3 rounded-[32px] px-4 py-4", "border border-app bg-[var(--app-panel)]")}>
              <button type="button" onClick={() => void handleAccept()} className={cn("rounded-full px-6 py-3 text-sm font-semibold", "bg-[var(--app-cyan)] text-primary-foreground")}>Join call</button>
              <button type="button" onClick={() => void handleEnd()} className="rounded-full bg-danger px-6 py-3 text-sm font-semibold text-danger-foreground transition-[transform,opacity] hover:opacity-92">Reject</button>
            </div>
          ) : (
            <div className={cn("mx-auto grid w-full grid-cols-5 gap-2 rounded-[30px] px-3 py-3 md:flex md:w-fit md:flex-wrap md:items-center md:justify-center md:rounded-[34px] md:px-4", "border border-app bg-[var(--app-panel)]")}>
              <button type="button" onClick={toggleMic} className={cn("inline-flex h-11 w-11 items-center justify-center rounded-full border transition md:h-12 md:w-12", micEnabled ? ("border-app bg-[var(--app-panel)] text-app hover:bg-panel-soft") : "border-[var(--app-accent)]/20 bg-[var(--app-accent)]/10 text-[var(--app-accent)]")}>{micEnabled ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}</button>
              {call.mode === "video" ? <button type="button" onClick={toggleCamera} className={cn("inline-flex h-11 w-11 items-center justify-center rounded-full border transition md:h-12 md:w-12", cameraEnabled ? ("border-app bg-[var(--app-panel)] text-app hover:bg-panel-soft") : "border-[var(--app-accent)]/20 bg-[var(--app-accent)]/10 text-[var(--app-accent)]")}>{cameraEnabled ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}</button> : null}
              {call.mode === "video" ? <button type="button" onClick={() => void handleSwitchCamera()} className={cn("inline-flex h-11 w-11 items-center justify-center rounded-full border transition md:h-12 md:w-12", "border-app bg-[var(--app-panel)] text-app hover:bg-panel-soft")}><RefreshCw className="h-5 w-5" /></button> : null}
              {call.mode === "video" ? <button type="button" onClick={() => void (isScreenSharing ? stopScreenShare() : startScreenShare())} className={cn("inline-flex h-11 w-11 items-center justify-center rounded-full border transition md:h-12 md:w-12", isScreenSharing ? ("border-[var(--app-cyan)]/20 bg-[var(--app-cyan)]/10 text-[var(--app-cyan)]") : "border-app bg-[var(--app-panel)] text-app hover:bg-panel-soft")}><MonitorUp className="h-5 w-5" /></button> : null}
              <button type="button" onClick={() => setShowReactionTray((current) => !current)} className={cn("inline-flex h-11 w-11 items-center justify-center rounded-full border transition md:h-12 md:w-12", showReactionTray ? ("border-[var(--app-cyan)]/20 bg-[var(--app-cyan)]/10 text-[var(--app-cyan)]") : "border-app bg-[var(--app-panel)] text-app hover:bg-panel-soft")}><SmilePlus className="h-5 w-5" /></button>
              {call.mode === "video" ? <button type="button" onClick={() => setShowLensTray((current) => !current)} className={cn("inline-flex h-11 w-11 items-center justify-center rounded-full border transition md:h-12 md:w-12", showLensTray ? ("border-[var(--app-cyan)]/20 bg-[var(--app-cyan)]/10 text-[var(--app-cyan)]") : "border-app bg-[var(--app-panel)] text-app hover:bg-panel-soft")}><Sparkles className="h-5 w-5" /></button> : null}
              <button type="button" onClick={() => setSpeakerEnabled((current) => !current)} className={cn("inline-flex h-11 w-11 items-center justify-center rounded-full border transition md:h-12 md:w-12", speakerEnabled ? ("border-app bg-[var(--app-panel)] text-app hover:bg-panel-soft") : "border-app bg-panel-soft text-app-muted")}>{speakerEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}</button>
              <button type="button" onClick={() => setCaptionsEnabled((current) => !current)} className={cn("inline-flex h-11 w-11 items-center justify-center rounded-full border transition md:h-12 md:w-12", captionsEnabled ? ("border-[var(--app-cyan)]/20 bg-[var(--app-cyan)]/10 text-[var(--app-cyan)]") : "border-app bg-[var(--app-panel)] text-app hover:bg-panel-soft")}><Captions className="h-5 w-5" /></button>
              <button type="button" onClick={() => void handleEnd()} className="col-span-1 inline-flex h-11 w-11 items-center justify-center rounded-full bg-danger text-danger-foreground transition-[transform,opacity] hover:opacity-92 md:h-14 md:w-14"><PhoneOff className="h-5 w-5" /></button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
