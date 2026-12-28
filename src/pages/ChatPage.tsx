import { FormEvent, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, ComponentType, CSSProperties } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Ban,
  Bell,
  BookImage,
  Camera,
  Clock3,
  Edit3,
  Flag,
  Gamepad2,
  Loader2,
  Lock,
  MessageSquareText,
  Mic,
  Palette,
  Paperclip,
  PhoneCall,
  Pin,
  Plus,
  PlugZap,
  Rocket,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Smile,
  Square,
  Star,
  TimerReset,
  Youtube,
  Users2,
  Video,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/supabaseApi";
import type {
  CallHistoryRecord,
  CallSessionRecord,
  ChatSummary,
  BlockedUserRecord,
  MediaUsageRecord,
  MediaRoomRecord,
  MessageRecord,
  MessageEditRecord,
  ContactKeyVerificationRecord,
  DeviceKeyRecord,
  KeyChangeEventRecord,
  ReportCategory,
  ScreenEffectType,
  StoryRecord,
  TabType,
  UserProfile,
  UserSettings,
} from "../lib/appTypes";
import Avatar from "../components/Avatar";
import ChatEmptyState from "../components/ChatEmptyState";
import AudioWaveformPlayer from "../components/AudioWaveformPlayer";
import MessageBubble from "../components/MessageBubble";
import VirtualizedChatList from "../components/VirtualizedChatList";
import VirtualizedMessageList from "../components/VirtualizedMessageList";
import type { ConvoCadePlayMode } from "../components/convocade/ConvoCadeDetail";
import { compressImageFile } from "../utils/imageCompression";
import { useAuthContext } from "../contexts/AuthContext";
import { useThemeContext } from "../contexts/ThemeContext";
import { applyBrandColor, getDefaultBrandColor } from "../lib/brandColor";
import { getChatTheme, type ChatThemeId } from "../lib/chatThemes";
import { captureAppException } from "../lib/errorMonitoring";
import { normalizeBackendUrl, YOUTUBE_SESSION_STORAGE_KEY } from "../lib/media";
import { buildYouTubeShareUrl } from "../lib/youtube";
import { readMediaFromDevice, saveMediaToDevice } from "../utils/localMediaCache";
import { uploadChatBackupToDrive } from "../utils/googleDriveBackup";
import {
  buildPairwiseSecurityCode,
  encryptMessageForParticipants,
  formatKeyFingerprint,
  isEncryptedMessagePayload,
  SECURITY_CODE_MECHANISM,
  SECURITY_CODE_VERSION,
} from "../utils/crypto";
import {
  clearSessionChatCache,
  exportPassphraseEncryptedChatBackup,
  getChatCacheEnabled,
  getLastChatBackupAt,
  readChatCacheSnapshot,
  saveChatToSessionCache,
  setChatCacheEnabled as persistChatCacheEnabled,
  setLastChatBackupAt,
} from "../utils/sessionChatCache";
import { cn } from "../utils/cn";
import { SoundManager } from "../utils/sounds";
import { buildWaveformPeaks } from "../utils/audioEngine";
import {
  getErrorMessage,
  idleTransferState,
  isLikelyNetworkError,
  retryAsync,
  type RetryStatus,
  type TransferState,
} from "../utils/reliability";
import {
  createClientSendId,
  queuedMessageToRecord,
  type OutboxMessagePayload,
} from "../utils/offlineOutbox";
import { useMediaUploadManager } from "../hooks/useMediaUploadManager";
import { useOfflineOutboxManager } from "../hooks/useOfflineOutboxManager";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { useChatBackend } from "../hooks/useChatBackend";
import { emitTypingState, useRealtimeMessaging } from "../hooks/useRealtimeMessaging";
import {
  buildSendMessageArgs,
  requireSuccessfulSendResult,
  type SendMessageResult,
} from "../services/messageSendService";
import {
  getSoundPreferences,
  setSoundPreferences,
  type BuiltInNotificationToneId,
  type BuiltInRingtoneId,
  type SoundPreferences,
} from "../utils/soundPreferences";
import { getDisplayName } from "../utils/users";
import DesktopRail from "./chat/DesktopRail";
import MobileTabBar from "./chat/MobileTabBar";
import {
  COMPOSER_EMOJIS,
  DEFAULT_CHAT_PREFERENCES,
  ENABLE_LEGACY_FEATURES_PANEL,
} from "./chat/chatConfig";
import { detectScreenEffect, isCacheableMessageType, readFileAsDataUrl } from "./chat/chatHelpers";
import type {
  FriendRequestRecord,
  ProfileDraft,
  SearchUser,
  SettingsView,
  YouTubeLibraryItem,
} from "./chat/chatTypes";

const FeaturesTab = lazy(() => import("./chat/FeaturesTab"));
const FriendsTab = lazy(() => import("./chat/FriendsTab"));
const CommunitiesTab = lazy(() => import("./chat/CommunitiesTab"));
const SettingsTab = lazy(() => import("./chat/SettingsTab"));
const StoriesTab = lazy(() => import("./chat/StoriesTab"));
const CameraWithEffects = lazy(() => import("../components/CameraWithEffects"));
const CallOverlay = lazy(() => import("../components/CallOverlay"));
const CallsTab = lazy(() => import("../components/CallsTab"));
const ChatSettingsSheet = lazy(() => import("../components/chat/ChatSettingsSheet"));
const ScreenEffectOverlay = lazy(() => import("../components/ScreenEffectOverlay"));
const StatusComposer = lazy(() => import("../components/StatusComposer"));

const REPORT_CATEGORY_OPTIONS: Array<{ value: ReportCategory; label: string }> = [
  { value: "spam", label: "Spam or scams" },
  { value: "harassment", label: "Harassment or bullying" },
  { value: "hate", label: "Hate or discrimination" },
  { value: "sexual", label: "Sexual content" },
  { value: "violence", label: "Violence or threats" },
  { value: "self_harm", label: "Self-harm concern" },
  { value: "illegal", label: "Illegal activity" },
  { value: "privacy", label: "Privacy violation" },
  { value: "impersonation", label: "Impersonation" },
  { value: "other", label: "Other" },
];

type ReportTarget = {
  targetUserId?: string;
  chatId?: string;
  messageId?: string;
  storyId?: string;
  displayName: string;
  contextLabel: string;
};

type StarredMessageItem = {
  id: string;
  messageId: string;
  chatId: string;
  content: string;
  messageType: MessageRecord["messageType"];
  createdAt: number;
  starredAt: number;
  senderName: string;
  chatTitle: string;
};

type MessageSearchResult = {
  id: string;
  chatId: string;
  content: string;
  messageType: MessageRecord["messageType"];
  createdAt: number;
  senderName: string;
};

const STICKER_PACK = [
  String.fromCodePoint(0x1f44b),
  String.fromCodePoint(0x1f389),
  String.fromCodePoint(0x1f525),
  String.fromCodePoint(0x1faf6),
  String.fromCodePoint(0x2728),
  String.fromCodePoint(0x1f4af),
  String.fromCodePoint(0x1f60e),
  String.fromCodePoint(0x1f642),
];

const GIF_PACK = [
  { label: "Cheers", url: "https://media.giphy.com/media/3o7abldj0b3rxrZUxW/giphy.gif" },
  { label: "Yes", url: "https://media.giphy.com/media/111ebonMs90YLu/giphy.gif" },
  { label: "Typing", url: "https://media.giphy.com/media/ule4vhcY1xEKQ/giphy.gif" },
  { label: "Launch", url: "https://media.giphy.com/media/xT9IgzoKnwFNmISR8I/giphy.gif" },
];

function getCompactMessagePreview(message: MessageRecord) {
  switch (message.messageType) {
    case "image":
      return message.fileName || "Photo";
    case "video":
      return message.fileName || "Video";
    case "audio":
      return "Voice note";
    case "file":
      return message.fileName || "File";
    case "poll":
      return message.content || "Poll";
    case "contact":
      return "Contact";
    case "location":
      return "Location";
    case "youtube":
      return "YouTube";
    case "sticker":
      return "Sticker";
    case "gif":
      return "GIF";
    case "game":
      return "Game";
    default: {
      const content = isEncryptedMessagePayload(message.content) ? "Encrypted message" : message.content.trim();
      return content || "Message";
    }
  }
}

export default function ChatPage({
  initialTab = "chats",
  initialSettingsView = "main",
}: {
  initialTab?: TabType;
  initialSettingsView?: "main" | "devices" | "connections";
}) {
  const {
    user,
    sessionToken,
    signOut,
    updateProfile,
    deleteAccount,
    encryptionReady,
    currentDeviceId,
    currentDeviceName,
    currentPublicKeyFingerprint,
    getEncryptionPrivateKey,
  } = useAuthContext();
  const { theme, toggleTheme } = useThemeContext();
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [isMobileAddFriendOpen, setIsMobileAddFriendOpen] = useState(false);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [selectedStoryId, setSelectedStoryId] = useState<string | null>(null);
  const [chatSearch, setChatSearch] = useState("");
  const [chatFilter, setChatFilter] = useState<"all" | "unread" | "groups">("all");
  const [chatMessageSearch, setChatMessageSearch] = useState("");
  const [isChatSearchOpen, setIsChatSearchOpen] = useState(false);
  const [isContactSheetOpen, setIsContactSheetOpen] = useState(false);
  const [friendSearch, setFriendSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [groupName, setGroupName] = useState("");
  const [groupTargets, setGroupTargets] = useState<string[]>([]);
  const [messageText, setMessageText] = useState("");
  const [showComposerEmojiPicker, setShowComposerEmojiPicker] = useState(false);
  const [showStickerGifPicker, setShowStickerGifPicker] = useState(false);
  const [messageType, setMessageType] = useState<MessageRecord["messageType"]>("text");
  const [attachmentMediaAssetId, setAttachmentMediaAssetId] = useState<string | null>(null);
  const [attachmentStorageId, setAttachmentStorageId] = useState<string | null>(null);
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachmentMimeType, setAttachmentMimeType] = useState<string | null>(null);
  const [attachmentFileName, setAttachmentFileName] = useState("");
  const [attachmentFileSize, setAttachmentFileSize] = useState<number | undefined>(undefined);
  const [replyingTo, setReplyingTo] = useState<MessageRecord | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<MessageRecord | null>(null);
  const [disappearingSeconds, setDisappearingSeconds] = useState(0);
  const [pollDraft, setPollDraft] = useState("Yes\nNo");
  const [sharedContactUserId, setSharedContactUserId] = useState("");
  const [voiceNoteUrl, setVoiceNoteUrl] = useState("");
  const [voiceNoteDuration, setVoiceNoteDuration] = useState<number | null>(null);
  const [voiceNoteWaveform, setVoiceNoteWaveform] = useState<number[] | null>(null);
  const [localMediaUrls, setLocalMediaUrls] = useState<Record<string, string>>({});
  const [isRecordingVoiceNote, setIsRecordingVoiceNote] = useState(false);
  const [isUploadingVoiceNote, setIsUploadingVoiceNote] = useState(false);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [attachmentUploadState, setAttachmentUploadState] = useState<TransferState>(idleTransferState);
  const [voiceUploadState, setVoiceUploadState] = useState<TransferState>(idleTransferState);
  const [isCameraEffectsOpen, setIsCameraEffectsOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [storyMediaUrl, setStoryMediaUrl] = useState("");
  const [storyMediaFileName, setStoryMediaFileName] = useState("");
  const [storyMediaType, setStoryMediaType] = useState<StoryRecord["mediaType"]>("image");
  const [storyAudienceMode, setStoryAudienceMode] = useState<StoryRecord["audienceMode"]>("contacts");
  const [storyAudienceUserIds, setStoryAudienceUserIds] = useState<string[]>([]);
  const [isUploadingStoryMedia, setIsUploadingStoryMedia] = useState(false);
  const [storyUploadState, setStoryUploadState] = useState<TransferState>(idleTransferState);
  const [mediaRoomUrl, setMediaRoomUrl] = useState("");
  const [mediaRoomType, setMediaRoomType] = useState<MediaRoomRecord["mediaType"]>("youtube");
  const [youtubeLibrary, setYouTubeLibrary] = useState<YouTubeLibraryItem[]>([]);
  const [isYouTubePickerOpen, setIsYouTubePickerOpen] = useState(false);
  const [translatedMessages, setTranslatedMessages] = useState<Record<string, string | null>>({});
  const [smartReplies, setSmartReplies] = useState<string[]>([]);
  const [isGeneratingSmartReplies, setIsGeneratingSmartReplies] = useState(false);
  const [catchUpSummary, setCatchUpSummary] = useState<string[]>([]);
  const [isSummarizingCatchUp, setIsSummarizingCatchUp] = useState(false);
  const [activeScreenEffect, setActiveScreenEffect] = useState<ScreenEffectType | null>(null);
  const [isMobileThreadOpen, setIsMobileThreadOpen] = useState(false);
  const [isChatSettingsOpen, setIsChatSettingsOpen] = useState(false);
  const [showArchivedChats, setShowArchivedChats] = useState(false);
  const [activeThreadMessageId, setActiveThreadMessageId] = useState<string | null>(null);
  const [editingMessage, setEditingMessage] = useState<MessageRecord | null>(null);
  const [isPublishingStory, setIsPublishingStory] = useState(false);
  const [isStoryStudioOpen, setIsStoryStudioOpen] = useState(false);
  const [mobileComposerOffset, setMobileComposerOffset] = useState(0);
  const [editDraft, setEditDraft] = useState("");
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isEnhancingBio, setIsEnhancingBio] = useState(false);
  const [avatarFileName, setAvatarFileName] = useState("");
  const [avatarStorageId, setAvatarStorageId] = useState<string | null>(null);
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [minimizedGameIds, setMinimizedGameIds] = useState<string[]>([]);
  const [requestedGamePlayMode, setRequestedGamePlayMode] = useState<ConvoCadePlayMode | null>(null);
  const [sessionUnlockedChatIds, setSessionUnlockedChatIds] = useState<string[]>([]);
  const isOnline = useOnlineStatus();
  useRealtimeMessaging({ sessionToken, user, selectedChatId });
  const [messageSendState, setMessageSendState] = useState<{
    status: RetryStatus | "blocked-offline";
    attempt: number;
    error?: string;
  }>({ status: "idle", attempt: 0 });
  const [lastFailedMessageSubmitter, setLastFailedMessageSubmitter] = useState<(() => Promise<void>) | null>(null);
  const [callStartState, setCallStartState] = useState<{
    status: RetryStatus | "blocked-offline";
    attempt: number;
    error?: string;
  }>({ status: "idle", attempt: 0 });
  const [lastFailedCallStarter, setLastFailedCallStarter] = useState<(() => Promise<void>) | null>(null);
  const [soundPreferences, setSoundPreferencesState] = useState<SoundPreferences>(() =>
    getSoundPreferences()
  );
  const [chatCacheEnabled, setChatCacheEnabled] = useState(() => getChatCacheEnabled());
  const [isBackingUpChats, setIsBackingUpChats] = useState(false);
  const [backupPassphrase, setBackupPassphrase] = useState("");
  const [lastChatBackupAt, setLastChatBackupAtState] = useState<number | null>(() => getLastChatBackupAt());
  const [settingsView, setSettingsView] = useState<SettingsView>(initialSettingsView);
  const [currentSecurityCode, setCurrentSecurityCode] = useState("");
  const [blockingUserId, setBlockingUserId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [reportCategory, setReportCategory] = useState<ReportCategory>("spam");
  const [reportDetails, setReportDetails] = useState("");
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>({
    displayName: user?.displayName ?? user?.username ?? "",
    bio: user?.bio || user?.statusMessage || "",
    avatarUrl: user?.avatarUrl ?? "",
    language: user?.language ?? "en",
    statusMessage: user?.statusMessage ?? "",
    accentColor: user?.accentColor ?? getDefaultBrandColor(),
  });
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceStartedAtRef = useRef<number | null>(null);
  const readTimerRef = useRef<number | null>(null);
  const messageListRef = useRef<HTMLDivElement | null>(null);
  const messageComposerRef = useRef<HTMLTextAreaElement | null>(null);
  const chatSearchInputRef = useRef<HTMLInputElement | null>(null);
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);
  const storyMediaInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const chatBackgroundInputRef = useRef<HTMLInputElement | null>(null);
  const notificationToneInputRef = useRef<HTMLInputElement | null>(null);
  const ringtoneInputRef = useRef<HTMLInputElement | null>(null);
  const lastScreenEffectMessageIdRef = useRef<string | null>(null);
  const lastIncomingSoundMessageIdRef = useRef<string | null>(null);
  const localMediaUrlRef = useRef<Record<string, string>>({});
  const libreTranslateApiUrl = useMemo(
    () => normalizeBackendUrl(import.meta.env.VITE_LIBRETRANSLATE_API_URL),
    []
  );

  const setDeviceMediaUrl = (messageId: string, blob: Blob) => {
    const previousUrl = localMediaUrlRef.current[messageId];
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }
    const nextUrl = URL.createObjectURL(blob);
    localMediaUrlRef.current[messageId] = nextUrl;
    setLocalMediaUrls((current) => ({ ...current, [messageId]: nextUrl }));
  };

  const cacheMediaLocally = async (message: MessageRecord, blob: Blob) => {
    if (!isCacheableMessageType(message.messageType)) return;
    await saveMediaToDevice({
      messageId: message.id,
      blob,
      fileName: message.fileName || `${message.messageType}-asset`,
      mediaType: message.messageType,
      cachedAt: Date.now(),
    });
    setDeviceMediaUrl(message.id, blob);
  };

  const resetTransferState = (setter: (state: TransferState) => void) => {
    setter({ ...idleTransferState });
  };

  const resetComposer = useCallback(() => {
    setMessageText("");
    setAttachmentMediaAssetId(null);
    setAttachmentStorageId(null);
    setAttachmentUrl("");
    setAttachmentMimeType(null);
    setAttachmentFileName("");
    setAttachmentFileSize(undefined);
    setMessageType("text");
    setReplyingTo(null);
    setForwardingMessage(null);
    setDisappearingSeconds(0);
    setSharedContactUserId("");
    setPollDraft("Yes\nNo");
    setVoiceNoteUrl("");
    setVoiceNoteDuration(null);
    setVoiceNoteWaveform(null);
    setShowStickerGifPicker(false);
    setShowComposerEmojiPicker(false);
    resetTransferState(setAttachmentUploadState);
    resetTransferState(setVoiceUploadState);
    setSmartReplies([]);
  }, []);

  const handleResumedMessageUpload = useCallback(
    (job: { mediaKind: MessageRecord["messageType"]; mimeType: string; fileName: string; sizeBytes: number }, asset: { mediaAssetId: string; storageId: string; fileUrl: string }) => {
      setMessageType(job.mediaKind);
      setAttachmentMediaAssetId(asset.mediaAssetId);
      setAttachmentStorageId(asset.storageId);
      setAttachmentUrl(asset.fileUrl ?? "");
      setAttachmentMimeType(job.mimeType || null);
      setAttachmentFileName(job.fileName);
      setAttachmentFileSize(job.sizeBytes);
      toast.success("Resumed media upload is ready to send.");
    },
    []
  );

  const {
    pendingMediaUploads,
    uploadFileToSupabaseStorage,
  } = useMediaUploadManager({
    userId: user.id,
    sessionToken,
    isOnline,
    selectedChatId,
    attachmentStorageId,
    onResumeProgress: setAttachmentUploadState,
    onResumedMessageUpload: handleResumedMessageUpload,
  });

  const handleMessageSendIdle = useCallback(() => {
    setLastFailedMessageSubmitter(null);
    setMessageSendState({ status: "idle", attempt: 0 });
  }, []);

  const {
    offlineOutbox,
    resendReceipts,
    isOutboxRetrying,
    refreshOfflineOutbox,
    drainOfflineOutbox,
    enqueueMessageForRetry,
  } = useOfflineOutboxManager({
    userId: user.id,
    sessionToken,
    isOnline,
    selectedChatId,
    onResetComposer: resetComposer,
    onMessageSendIdle: handleMessageSendIdle,
  });

  const {
    queries: {
      chats,
      chatDetail,
      messageEditHistory,
      friendBundle,
      storyFeed,
      starredMessagesQuery,
      settings,
      mediaUsage,
      blockedUsers,
      moderationAccess,
      keySecurity,
      contactKeyVerifications,
      liveCall,
      incomingCall,
      callHistory,
      userResults,
      serverMessageSearch,
    },
    mutations: {
      createDirect,
      createGroup,
      sendMessage,
      startGame,
      markDelivered,
      markRead,
      setTyping,
      reactToMessage,
      toggleStarMessage,
      editMessage,
      markMediaCached,
      voteOnPoll,
      syncMediaRoom,
      startCall,
      answerCall,
      endCall,
      sendFriendRequest,
      acceptFriendRequest,
      rejectFriendRequest,
      removeFriend,
      blockUser,
      unblockUser,
      createReport,
      verifyCurrentDevice,
      revokeDeviceKey,
      verifyContactKey,
      createStory,
      removeStory,
      viewStory,
      reactToStory,
      updateSettings,
      updateChatPreferences,
      savePushSubscription,
    },
    actions: {
      translateTextAction,
      generateSmartRepliesAction,
      enhanceBioAction,
      moderateMessageAction,
      summarizeCatchUpAction,
    },
  } = useChatBackend({
    sessionToken,
    selectedChatId,
    editingMessageId: editingMessage?.id,
    activeThreadMessageId,
    userSearch,
    chatMessageSearch,
  });

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const handleServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type === "outbox-sync") {
        void drainOfflineOutbox();
      }
      if (event.data?.type === "notification-click") {
        const notificationData = event.data.notificationData ?? {};
        const chatId = typeof notificationData.chatId === "string" ? notificationData.chatId : null;
        const callSessionId =
          typeof notificationData.callSessionId === "string" ? notificationData.callSessionId : null;
        if (chatId) {
          setSelectedChatId(chatId);
          setActiveTab("chats");
        }
        if (sessionToken && callSessionId && event.data.action === "accept-call") {
          void retryAsync(() =>
            answerCall({ sessionToken, callSessionId: callSessionId as never })
          ).catch((error: unknown) => {
            toast.error(getErrorMessage(error, "Could not join call."));
          });
        }
        if (sessionToken && callSessionId && event.data.action === "decline-call") {
          void retryAsync(() =>
            endCall({ sessionToken, callSessionId: callSessionId as never })
          ).catch((error: unknown) => {
            toast.error(getErrorMessage(error, "Could not decline call."));
          });
        }
      }
    };
    navigator.serviceWorker.addEventListener("message", handleServiceWorkerMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", handleServiceWorkerMessage);
    };
  }, [answerCall, drainOfflineOutbox, endCall, sessionToken]);

  useEffect(() => {
    if (initialTab === "settings") {
      setSettingsView(initialSettingsView);
    }
  }, [initialSettingsView, initialTab]);

  useEffect(() => {
    if (user) {
      setAvatarStorageId(null);
      setProfileDraft({
        displayName: user.displayName,
        bio: user.bio || user.statusMessage || "",
        avatarUrl: user.avatarUrl,
        language: user.language,
        statusMessage: user.bio || user.statusMessage || "",
        accentColor: user.accentColor,
      });
    }
  }, [user]);

  useEffect(() => {
    applyBrandColor(user?.accentColor ?? getDefaultBrandColor());
  }, [theme, user?.accentColor]);

  useEffect(() => {
    if (!chats?.length) {
      setSelectedChatId(null);
      return;
    }
    if (selectedChatId && !chats.some((chat) => chat.id === selectedChatId)) {
      setSelectedChatId(null);
    }
  }, [chats, selectedChatId]);

  useEffect(() => {
    if (!selectedChatId) {
      setIsChatSettingsOpen(false);
    }
  }, [selectedChatId]);

  useEffect(() => {
    if (activeTab !== "chats") {
      setIsMobileThreadOpen(false);
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "settings") {
      setSettingsView("main");
    }
  }, [activeTab]);

  const handlePrimaryTabChange = useCallback((tab: TabType) => {
    if (tab === "features" && activeTab !== "features") {
      setSelectedGameId(null);
    }
    setActiveTab(tab);
    if (tab === "settings") {
      setSettingsView("main");
    }
  }, [activeTab]);

  const handleProfileOpen = useCallback(() => {
    setActiveTab("settings");
    setSettingsView("profile");
  }, []);

  const handleRestoreMinimizedGame = useCallback((gameId: string) => {
    setSelectedGameId(gameId);
    setActiveTab("features");
  }, []);

  useEffect(() => {
    const handleOpenGame = (event: Event) => {
      const detail = (event as CustomEvent<{ gameId?: string; playMode?: ConvoCadePlayMode }>).detail;
      if (!detail?.gameId) return;
      setRequestedGamePlayMode(detail.playMode ?? "online");
      setSelectedGameId(detail.gameId);
      setMinimizedGameIds((current) =>
        current.includes(detail.gameId!) ? current : [detail.gameId!, ...current]
      );
      setActiveTab("features");
      setIsMobileThreadOpen(false);
    };

    window.addEventListener("convosphere:open-game", handleOpenGame);
    return () => window.removeEventListener("convosphere:open-game", handleOpenGame);
  }, []);

  useEffect(() => {
    if (!isChatSearchOpen) {
      setChatMessageSearch("");
      return;
    }

    window.setTimeout(() => {
      chatSearchInputRef.current?.focus();
    }, 0);
  }, [isChatSearchOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isCameraEffectsOpen) {
        setIsCameraEffectsOpen(false);
        return;
      }
      if (selectedChatId) {
        handleCloseActiveChat();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCameraEffectsOpen, selectedChatId]);

  useEffect(() => {
    setIsContactSheetOpen(false);
    setIsChatSearchOpen(false);
    setShowComposerEmojiPicker(false);
    setActiveThreadMessageId(null);
    setEditingMessage(null);
    setEditDraft("");
  }, [selectedChatId]);

  useEffect(() => {
    persistChatCacheEnabled(chatCacheEnabled);
    if (!chatCacheEnabled) {
      void clearSessionChatCache(user?.id);
    }
  }, [chatCacheEnabled, user?.id]);

  useEffect(() => {
    const stories = (storyFeed ?? []) as StoryRecord[];
    if (stories.length === 0) {
      setSelectedStoryId(null);
      return;
    }
    if (selectedStoryId && !stories.some((story) => story.id === selectedStoryId)) {
      setSelectedStoryId(null);
    }
  }, [selectedStoryId, storyFeed]);

  useEffect(() => {
    const cachedLibrary = sessionStorage.getItem(YOUTUBE_SESSION_STORAGE_KEY);
    if (!cachedLibrary) return;
    try {
      setYouTubeLibrary(JSON.parse(cachedLibrary) as YouTubeLibraryItem[]);
    } catch {
      sessionStorage.removeItem(YOUTUBE_SESSION_STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    if (!sessionToken || !selectedChatId) return;

    void markDelivered({ sessionToken, chatId: selectedChatId as never });

    if (readTimerRef.current) {
      window.clearTimeout(readTimerRef.current);
    }

    readTimerRef.current = window.setTimeout(() => {
      void markRead({ sessionToken, chatId: selectedChatId as never });
    }, 900);

    return () => {
      if (readTimerRef.current) {
        window.clearTimeout(readTimerRef.current);
        readTimerRef.current = null;
      }
    };
  }, [markDelivered, markRead, selectedChatId, sessionToken]);

  useEffect(() => {
    return () => {
      if (readTimerRef.current) {
        window.clearTimeout(readTimerRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const filteredChats = useMemo(() => {
    if (!chats) return [];
    const term = chatSearch.trim().toLowerCase();
    return chats.filter((chat) => {
      if (chatFilter === "unread" && chat.unreadCount <= 0) return false;
      if (chatFilter === "groups" && !chat.isGroup) return false;
      if (!term) return true;
      const participantNames = chat.participants.map((participant) => getDisplayName(participant.user)).join(" ");
      return [chat.name, chat.description, chat.lastMessagePreview, participantNames]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [chatFilter, chatSearch, chats]);

  const activeChats = useMemo(
    () =>
      filteredChats
        .filter((chat) => !chat.preferences?.isArchived)
        .sort(
          (a, b) =>
            Number(Boolean(b.preferences?.isPinned)) - Number(Boolean(a.preferences?.isPinned)) ||
            b.lastMessageAt - a.lastMessageAt
        ),
    [filteredChats]
  );
  const archivedChats = useMemo(
    () =>
      filteredChats
        .filter((chat) => chat.preferences?.isArchived)
        .sort(
          (a, b) =>
            Number(Boolean(b.preferences?.isPinned)) - Number(Boolean(a.preferences?.isPinned)) ||
            b.lastMessageAt - a.lastMessageAt
        ),
    [filteredChats]
  );
  const displayedChats = showArchivedChats ? archivedChats : activeChats;
  const isSearchingChats = chatSearch.trim().length > 0;

const availableUsers = useMemo(() => {
  if (!userSearch.trim()) return [];
  return (userResults ?? []) as SearchUser[];
}, [userResults, userSearch]);

  const friends = ((friendBundle?.friends ?? []) as UserProfile[]) || [];
  const filteredFriends = useMemo(() => {
    const term = friendSearch.trim().toLowerCase();
    if (!term) return friends;
    return friends.filter((friend) =>
      [friend.displayName, friend.email, friend.virtualNumber, friend.statusMessage, friend.bio]
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [friendSearch, friends]);
  const incomingRequests = ((friendBundle?.incoming ?? []) as FriendRequestRecord[]) || [];
  const outgoingRequests = ((friendBundle?.outgoing ?? []) as FriendRequestRecord[]) || [];
  const selectedFriend =
    filteredFriends.find((friend) => friend.id === selectedFriendId) ??
    filteredFriends[0] ??
    friends.find((friend) => friend.id === selectedFriendId) ??
    friends[0] ??
    null;
  useEffect(() => {
    if (friends.length === 0) {
      setSelectedFriendId(null);
      return;
    }
    if (!selectedFriendId || !friends.some((friend) => friend.id === selectedFriendId)) {
      setSelectedFriendId(friends[0].id);
    }
  }, [friends, selectedFriendId]);
  const typedUsers = (chatDetail?.typingUsers ?? []) as string[];
  const currentChatOutbox = useMemo(
    () =>
      offlineOutbox
        .filter((message) => message.chatId === selectedChatId)
        .map((message) => queuedMessageToRecord(message, user)),
    [offlineOutbox, selectedChatId, user]
  );
  const currentMessages = useMemo(
    () => {
      const serverMessages = (chatDetail?.messages ?? []) as MessageRecord[];
      const serverClientSendIds = new Set(
        serverMessages
          .map((message) => message.clientSendId)
          .filter((clientSendId): clientSendId is string => Boolean(clientSendId))
      );
      return [
        ...serverMessages,
        ...currentChatOutbox.filter(
          (message) => !message.clientSendId || !serverClientSendIds.has(message.clientSendId)
        ),
      ].sort((a, b) => a.createdAt - b.createdAt);
    },
    [chatDetail, currentChatOutbox]
  );
  const pendingOutboxCount = offlineOutbox.filter(
    (message) => message.status !== "conflict"
  ).length;
  const conflictedOutboxCount = offlineOutbox.filter(
    (message) => message.status === "conflict"
  ).length;
  const latestResendReceipt =
    resendReceipts.find((receipt) => Date.now() - receipt.sentAt < 5 * 60 * 1000) ?? null;
  const starredMessages = ((starredMessagesQuery ?? []) as Array<StarredMessageItem | null>).filter(
    (item): item is StarredMessageItem => Boolean(item)
  );
  const starredMessageIds = useMemo(
    () => new Set(starredMessages.map((item) => item.messageId)),
    [starredMessages]
  );
  const serverSearchResults = ((serverMessageSearch ?? []) as MessageSearchResult[]).filter(
    (result) => result.chatId === selectedChatId
  );
  const threadReplyMap = useMemo(() => {
    const map = new Map<string, MessageRecord[]>();
    for (const message of currentMessages) {
      if (!message.replyToMessageId) continue;
      const current = map.get(message.replyToMessageId) ?? [];
      current.push(message);
      map.set(message.replyToMessageId, current);
    }
    return map;
  }, [currentMessages]);
  const rootMessages = useMemo(
    () => currentMessages.filter((message) => !message.replyToMessageId || !currentMessages.some((item) => item.id === message.replyToMessageId)),
    [currentMessages]
  );
  const currentChat = (chatDetail?.chat ?? null) as (ChatSummary & { participants: ChatSummary["participants"] }) | null;
  const currentCounterpart = useMemo(
    () =>
      currentChat?.isGroup
        ? null
        : currentChat?.participants.find((participant) => participant.userId !== user.id)?.user ?? null,
    [currentChat, user.id]
  );
  const currentChatSummary = (chats ?? []).find((chat) => chat.id === selectedChatId) ?? null;
  const currentChatTitle = currentChat
    ? currentChat.isGroup
      ? currentChat.name || "Untitled group"
      : getDisplayName(currentCounterpart, "Direct chat")
    : "Direct chat";
  const currentChatPreferences =
    currentChat?.preferences ?? currentChatSummary?.preferences ?? DEFAULT_CHAT_PREFERENCES;
  const currentNotificationTone =
    (currentChatPreferences.notificationTone as BuiltInNotificationToneId | null) ??
    soundPreferences.notificationTone;
  const currentRingtoneTone =
    (currentChatPreferences.ringtoneTone as BuiltInRingtoneId | null) ??
    soundPreferences.ringtoneTone;
  const currentChatTheme = getChatTheme(currentChatPreferences.themeId);
  const isCurrentChatLocked =
    Boolean(currentChat?.preferences.isLocked) &&
    !sessionUnlockedChatIds.includes(currentChat?.id ?? "");
  const allChats = ((chats ?? []) as ChatSummary[]) ?? [];
  useEffect(() => {
    if (typeof window === "undefined" || allChats.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const chatId = params.get("chat");
    if (!chatId || !allChats.some((chat) => chat.id === chatId)) return;
    setSelectedChatId(chatId);
    setActiveTab("chats");
    params.delete("chat");
    params.delete("call");
    const nextSearch = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`
    );
  }, [allChats]);
  const visibleMessages = useMemo(() => {
    const term = chatMessageSearch.trim().toLowerCase();
    if (!term) return rootMessages;
    return rootMessages.filter((message) =>
      [
        message.sender?.displayName ?? message.sender?.username ?? "",
        message.fileName ?? "",
        message.sharedContact?.displayName ?? message.sharedContact?.username ?? "",
        message.replyPreview?.content ?? "",
        isEncryptedMessagePayload(message.content) ? "Encrypted message" : message.content,
        ...(threadReplyMap.get(message.id)?.map((reply) => reply.content) ?? []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [chatMessageSearch, rootMessages, threadReplyMap]);
  const activeThreadRoot = useMemo(
    () => rootMessages.find((message) => message.id === activeThreadMessageId) ?? null,
    [activeThreadMessageId, rootMessages]
  );
  const activeThreadReplies = useMemo(
    () => (activeThreadRoot ? threadReplyMap.get(activeThreadRoot.id) ?? [] : []),
    [activeThreadRoot, threadReplyMap]
  );
  const mediaRoom = (chatDetail as { mediaRoom?: MediaRoomRecord | null } | undefined)?.mediaRoom ?? null;
  const activeCall = (chatDetail as { activeCall?: CallSessionRecord | null } | undefined)?.activeCall ?? null;
  const liveCallResult = liveCall as CallSessionRecord | null | undefined;
  const incomingCallResult = incomingCall as CallSessionRecord | null | undefined;
  const currentLiveCall =
    liveCallResult ?? incomingCallResult ?? (liveCall === undefined ? activeCall : null);
  const sharedItems =
    ((chatDetail as {
      shared?: {
        media: MessageRecord[];
        links: MessageRecord[];
        docs: MessageRecord[];
      };
    } | undefined)?.shared ?? {
      media: [],
      links: [],
      docs: [],
    });
  const currentSettings = (settings as UserSettings | undefined) ?? {
    notificationsEnabled: true,
    soundsEnabled: true,
    vibrationEnabled: true,
    quietHoursEnabled: false,
    readReceiptsEnabled: true,
    lastSeenEnabled: true,
    autoTranslateEnabled: false,
    encryptionEnabled: false,
  };
  const currentMediaUsage = (mediaUsage as MediaUsageRecord | undefined) ?? {
    bytesUsed: 0,
    bytesReserved: pendingMediaUploads.reduce((sum, job) => sum + job.sizeBytes, 0),
    bytesQuota: 2 * 1024 * 1024 * 1024,
    bytesAvailable: 2 * 1024 * 1024 * 1024,
    assetCount: 0,
    updatedAt: Date.now(),
  };
  const blockedContacts = useMemo(
    () => ((blockedUsers ?? []) as BlockedUserRecord[]),
    [blockedUsers]
  );
  const blockedUserIds = useMemo(
    () => new Set(blockedContacts.map((block) => block.user?.id ?? block.blockedUserId)),
    [blockedContacts]
  );
  const isCurrentCounterpartBlocked = currentCounterpart
    ? blockedUserIds.has(currentCounterpart.id)
    : false;
  const deviceKeys = ((keySecurity as { deviceKeys?: DeviceKeyRecord[] } | undefined)?.deviceKeys ?? []);
  const keyChangeEvents = ((keySecurity as { keyChanges?: KeyChangeEventRecord[] } | undefined)?.keyChanges ?? []);
  const contactVerifications = ((contactKeyVerifications ?? []) as ContactKeyVerificationRecord[]);
  const currentContactVerification = currentCounterpart
    ? contactVerifications.find((verification) => verification.targetUserId === currentCounterpart.id) ?? null
    : null;
  const currentCounterpartFingerprint = currentCounterpart?.publicKeyFingerprint ?? "";
  const currentFingerprint = user.publicKeyFingerprint || currentPublicKeyFingerprint;
  const currentContactKeyStatus =
    currentCounterpart && currentCounterpartFingerprint
      ? currentContactVerification?.targetPublicKeyFingerprint === currentCounterpartFingerprint
        ? "verified"
        : currentContactVerification
          ? "changed"
          : "unverified"
      : "missing";
  const currentSecurityCodeGroups = currentSecurityCode ? currentSecurityCode.split(" ") : [];
  const currentVerificationMechanismLabel =
    !currentContactVerification?.verificationMechanism ||
    currentContactVerification.verificationMechanism === SECURITY_CODE_MECHANISM
      ? "Manual compare"
      : currentContactVerification.verificationMechanism.replace(/_/g, " ");
  const currentVerificationVersionLabel =
    (currentContactVerification?.securityCodeVersion ?? SECURITY_CODE_VERSION) === SECURITY_CODE_VERSION
      ? "Pairwise v1"
      : (currentContactVerification?.securityCodeVersion ?? SECURITY_CODE_VERSION);
  const currentVerificationTimeLabel = currentContactVerification
    ? formatDistanceToNowStrict(currentContactVerification.verifiedAt, { addSuffix: true })
    : null;
  const currentEditHistory = (messageEditHistory ?? []) as MessageEditRecord[];
  const resolveMessageMedia = (message: MessageRecord): MessageRecord =>
    localMediaUrls[message.id]
      ? {
          ...message,
          attachmentUrl: localMediaUrls[message.id],
        }
      : message;
  const shouldReduceMotion = useReducedMotion();
  const statusStories = ((storyFeed ?? []) as StoryRecord[]);
  const callHistoryItems = ((callHistory ?? []) as CallHistoryRecord[]) ?? [];
  const missedCallCount = callHistoryItems.filter((call) => call.isMissed).length;
  const currentModerationAccess = (moderationAccess as
    | { isModerator: boolean; role: string; moderationStatus: string; restrictedUntil: number | null }
    | undefined) ?? {
    isModerator: false,
    role: "user",
    moderationStatus: user.moderationStatus ?? "clear",
    restrictedUntil: user.restrictedUntil ?? null,
  };
  const selectedStory = statusStories.find((story) => story.id === selectedStoryId) ?? statusStories[0] ?? null;
  const settingsMenuItems: Array<{
    id: Exclude<SettingsView, "main">;
    icon: ComponentType<{ className?: string }>;
    title: string;
    subtitle: string;
  }> = [
    { id: "appearance", icon: Palette, title: "Appearance", subtitle: "Theme mode, color aesthetic, and display controls" },
    { id: "account", icon: Settings2, title: "Account", subtitle: "Security, session, and account actions" },
    { id: "privacy", icon: Lock, title: "Privacy", subtitle: "Read receipts, quiet hours, and visibility" },
    { id: "chats", icon: MessageSquareText, title: "Chats", subtitle: "Translation and conversation defaults" },
    { id: "notifications", icon: Bell, title: "Notifications", subtitle: "Desktop alerts, sounds, and vibration" },
    { id: "storage", icon: TimerReset, title: "Storage and data", subtitle: "Media footprint and workspace usage" },
    { id: "starred", icon: Star, title: "Starred messages", subtitle: "Saved messages across chats" },
    { id: "devices", icon: PlugZap, title: "Connected devices", subtitle: "Mobile device status and session info" },
    { id: "connections", icon: Youtube, title: "Connections", subtitle: "Manage your YouTube connection" },
    ...(currentModerationAccess.isModerator
      ? [
          { id: "moderation" as const, icon: ShieldAlert, title: "Moderation", subtitle: "Reports, evidence, appeals, and audit logs" },
        ]
      : []),
    ...(currentModerationAccess.role === "admin"
      ? [
          { id: "security" as const, icon: ShieldCheck, title: "Security ops", subtitle: "Monitoring, rate limits, bot signals, and drills" },
        ]
      : []),
    { id: "help", icon: BookImage, title: "Help", subtitle: "Tips, support, and app information" },
    { id: "friends", icon: Users2, title: "Friends", subtitle: "Manage your connected circle" },
  ];
  const settingsTitle =
    settingsView === "main"
      ? "Settings"
      : settingsView === "profile"
        ? "Profile"
        : settingsView === "appearance"
          ? "Appearance"
          : settingsView === "account"
            ? "Account"
            : settingsView === "privacy"
              ? "Privacy"
              : settingsView === "chats"
                ? "Chats"
                : settingsView === "notifications"
                  ? "Notifications"
                  : settingsView === "storage"
                    ? "Storage and data"
                    : settingsView === "starred"
                      ? "Starred messages"
                    : settingsView === "devices"
                      ? "Connected devices"
                      : settingsView === "connections"
                        ? "Connections"
                      : settingsView === "moderation"
                        ? "Moderation"
                      : settingsView === "security"
                        ? "Security ops"
                      : settingsView === "help"
                        ? "Help"
                         : "Friends";
  const settingsInsetCardClass = theme === "light"
    ? "border border-app bg-[var(--app-panel)] p-3"
    : "border border-app bg-[var(--app-panel)] p-3";
  const settingsSoftButtonClass = theme === "light"
    ? "rounded-full border border-app bg-panel-soft px-3 py-2 text-xs text-app transition hover:bg-[var(--app-panel)]"
    : "rounded-full border border-app bg-panel-soft px-3 py-2 text-xs text-app transition hover:bg-[var(--app-panel)]";
  const settingsSoftChipClass = theme === "light"
    ? "rounded-full border border-app bg-[var(--app-panel)] px-3 py-1.5 text-xs text-app transition hover:bg-panel-soft"
    : "rounded-full border border-app bg-[var(--app-panel)] px-3 py-1.5 text-xs text-app transition hover:bg-panel-soft";

  const currentChatBackgroundStyle = {
    paddingBottom: `calc(${isMobileThreadOpen ? 7 : 1.25}rem + ${mobileComposerOffset}px)`,
    backgroundColor: currentChatTheme.backgroundColor,
    backgroundImage: currentChatPreferences.backgroundImageUrl
      ? `linear-gradient(color-mix(in srgb, var(--background) 82%, transparent), color-mix(in srgb, var(--background) 92%, transparent)), url(${currentChatPreferences.backgroundImageUrl})`
      : currentChatTheme.backgroundImage,
    backgroundSize: currentChatPreferences.backgroundImageUrl ? "cover" : "auto",
    backgroundPosition: "center",
  } satisfies CSSProperties;

  useEffect(() => {
    if (!chatCacheEnabled || !user || !currentChat || currentMessages.length === 0) {
      return;
    }

    void saveChatToSessionCache({
      userId: user.id,
      chat: currentChat,
      messages: currentMessages,
    });
  }, [chatCacheEnabled, currentChat, currentMessages, user]);

  useEffect(() => {
    let cancelled = false;

    const buildCode = async () => {
      if (!currentCounterpart || !currentFingerprint || !currentCounterpartFingerprint) {
        setCurrentSecurityCode("");
        return;
      }

      const code = await buildPairwiseSecurityCode({
        currentUserId: user.id,
        currentPublicKeyFingerprint: currentFingerprint,
        targetUserId: currentCounterpart.id,
        targetPublicKeyFingerprint: currentCounterpartFingerprint,
      });

      if (!cancelled) {
        setCurrentSecurityCode(code);
      }
    };

    void buildCode();

    return () => {
      cancelled = true;
    };
  }, [currentCounterpart, currentCounterpartFingerprint, currentFingerprint, user.id]);

  useEffect(() => {
    return () => {
      Object.values(localMediaUrlRef.current).forEach((url) => URL.revokeObjectURL(url));
      localMediaUrlRef.current = {};
    };
  }, []);

  useEffect(() => {
    const previousUrls = Object.values(localMediaUrlRef.current);
    return () => {
      previousUrls.forEach((url) => URL.revokeObjectURL(url));
      localMediaUrlRef.current = {};
      setLocalMediaUrls({});
    };
  }, [selectedChatId]);

  useEffect(() => {
    if (!sessionToken) return;
    let cancelled = false;

    const syncLocalMedia = async () => {
      for (const message of currentMessages) {
        if (!isCacheableMessageType(message.messageType)) continue;

        const localRecord = await readMediaFromDevice(message.id);
        if (cancelled) return;
        if (localRecord) {
          setDeviceMediaUrl(message.id, localRecord.blob);
          continue;
        }

        if (!message.attachmentUrl) continue;

        try {
          const response = await fetch(message.attachmentUrl);
          if (!response.ok) continue;
          const blob = await response.blob();
          if (cancelled) return;
          await saveMediaToDevice({
            messageId: message.id,
            blob,
            fileName: message.fileName || `${message.messageType}-asset`,
            mediaType: message.messageType,
            cachedAt: Date.now(),
          });
          if (cancelled) return;
          setDeviceMediaUrl(message.id, blob);
          await markMediaCached({
            sessionToken,
            messageId: message.id as never,
          });
        } catch {
          // Keep the chat usable even if background caching fails.
        }
      }
    };

    void syncLocalMedia();

    return () => {
      cancelled = true;
    };
  }, [currentMessages, markMediaCached, sessionToken]);

  useEffect(() => {
    const list = messageListRef.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
  }, [typedUsers.length, visibleMessages.length]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) {
      return;
    }

    const viewport = window.visualViewport;
    const updateComposerOffset = () => {
      const offset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      setMobileComposerOffset(offset);

      const list = messageListRef.current;
      if (list && isMobileThreadOpen) {
        list.scrollTop = list.scrollHeight;
      }
    };

    updateComposerOffset();
    viewport.addEventListener("resize", updateComposerOffset);
    viewport.addEventListener("scroll", updateComposerOffset);

    return () => {
      viewport.removeEventListener("resize", updateComposerOffset);
      viewport.removeEventListener("scroll", updateComposerOffset);
    };
  }, [isMobileThreadOpen]);

  useEffect(() => {
    if (
      !sessionToken ||
      !currentSettings.notificationsEnabled ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      return;
    }

    let cancelled = false;

    const ensurePushSubscription = async () => {
      try {
        const permission =
          Notification.permission === "granted"
            ? "granted"
            : await Notification.requestPermission();
        if (permission !== "granted") return;

        const registration = await navigator.serviceWorker.ready;
        const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
        if (!vapidPublicKey) return;

        const toUint8Array = (value: string) => {
          const padding = "=".repeat((4 - (value.length % 4)) % 4);
          const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
          const raw = window.atob(base64);
          return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)));
        };

        const subscription =
          (await registration.pushManager.getSubscription()) ||
          (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: toUint8Array(vapidPublicKey),
          }));

        if (cancelled) return;
        const json = subscription.toJSON();
        if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return;

        await savePushSubscription({
          sessionToken,
          subscription: {
            endpoint: json.endpoint,
            keys: {
              p256dh: json.keys.p256dh,
              auth: json.keys.auth,
            },
          },
          userAgent: navigator.userAgent,
        });
      } catch (error) {
        console.error("Push setup failed", error);
        captureAppException(error, { source: "push_subscription_setup" });
      }
    };

    void ensurePushSubscription();

    return () => {
      cancelled = true;
    };
  }, [currentSettings.notificationsEnabled, savePushSubscription, sessionToken]);

  useEffect(() => {
    SoundManager.applyPreferences(soundPreferences);
    SoundManager.setEnabled(currentSettings.soundsEnabled);
  }, [currentSettings.soundsEnabled, soundPreferences]);

  useEffect(() => {
    if (!currentSettings.autoTranslateEnabled || !libreTranslateApiUrl || !currentMessages.length) {
      return;
    }

    let cancelled = false;
    const untranslated = currentMessages.filter(
      (message) =>
        message.messageType === "text" &&
        message.senderId !== user.id &&
        translatedMessages[message.id] === undefined
    );

    if (untranslated.length === 0) {
      return;
    }

    void Promise.all(
      untranslated.map(async (message) => {
        try {
          const result = await translateTextAction({
            apiUrl: libreTranslateApiUrl,
            text: message.content,
            targetLanguage: user.language,
          });
          return [message.id, result.translatedText ?? null] as const;
        } catch {
          return [message.id, null] as const;
        }
      })
    ).then((results) => {
      if (cancelled) return;
      const entries = results.filter(
        (result): result is readonly [string, string | null] => result !== null
      );
      if (entries.length === 0) return;
      setTranslatedMessages((current) => ({
        ...current,
        ...Object.fromEntries(entries),
      }));
    });

    return () => {
      cancelled = true;
    };
  }, [
    currentMessages,
    currentSettings.autoTranslateEnabled,
    libreTranslateApiUrl,
    translateTextAction,
    translatedMessages,
    user.id,
    user.language,
  ]);

  useEffect(() => {
    const latestIncoming =
      [...currentMessages]
        .reverse()
        .find((message) => message.senderId !== user.id && message.messageType === "text") ?? null;

    if (!latestIncoming) {
      return;
    }

    if (!lastIncomingSoundMessageIdRef.current) {
      lastIncomingSoundMessageIdRef.current = latestIncoming.id;
      return;
    }

    if (latestIncoming.id !== lastIncomingSoundMessageIdRef.current) {
      lastIncomingSoundMessageIdRef.current = latestIncoming.id;
      if (currentSettings.notificationsEnabled && currentSettings.soundsEnabled) {
        SoundManager.playNotificationTone(currentNotificationTone);
      }
    }
  }, [
    currentMessages,
    currentNotificationTone,
    currentSettings.notificationsEnabled,
    currentSettings.soundsEnabled,
    user.id,
  ]);

  useEffect(() => {
    const latestIncoming =
      [...currentMessages]
        .reverse()
        .find((message) => message.senderId !== user.id && message.messageType === "text") ?? null;

    if (!latestIncoming) {
      setSmartReplies([]);
      return;
    }

    let cancelled = false;
    setIsGeneratingSmartReplies(true);
    void generateSmartRepliesAction({
      apiUrl: import.meta.env.VITE_HUGGINGFACE_TEXT_API_URL,
      latestMessage: latestIncoming.content,
    })
      .then((replies) => {
        if (!cancelled) {
          setSmartReplies(replies);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsGeneratingSmartReplies(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentMessages, generateSmartRepliesAction, user.id]);

  useEffect(() => {
    setCatchUpSummary([]);
  }, [selectedChatId]);

  useEffect(() => {
    const latestWithEffect = [...currentMessages]
      .reverse()
      .find((message) => message.screenEffect);

    if (!latestWithEffect || latestWithEffect.id === lastScreenEffectMessageIdRef.current) {
      return;
    }

    lastScreenEffectMessageIdRef.current = latestWithEffect.id;
    setActiveScreenEffect(latestWithEffect.screenEffect);
    const timer = window.setTimeout(() => {
      setActiveScreenEffect(null);
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [currentMessages]);

  const handleCreateDirect = async (targetUserId: string) => {
    if (!sessionToken) return;
    try {
      const result = await createDirect({ sessionToken, targetUserId: targetUserId as never });
      setSelectedChatId(result.chatId);
      setIsMobileThreadOpen(true);
      setActiveTab("chats");
      SoundManager.playDing();
      toast.success("Direct chat ready.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create chat");
    }
  };

  const handleOpenReportTarget = (target: ReportTarget) => {
    setReportTarget(target);
    setReportCategory("spam");
    setReportDetails("");
    SoundManager.playModalOpen();
  };

  const handleReportUser = (profile: UserProfile) => {
    handleOpenReportTarget({
      targetUserId: profile.id,
      chatId: selectedChatId ?? undefined,
      displayName: getDisplayName(profile),
      contextLabel: "Account report",
    });
  };

  const handleReportMessage = (message: MessageRecord) => {
    handleOpenReportTarget({
      targetUserId: message.senderId !== user.id ? message.senderId : undefined,
      chatId: message.chatId,
      messageId: message.id,
      displayName: getDisplayName(message.sender, "message sender"),
      contextLabel: "Message report",
    });
  };

  const handleSubmitReport = async (event: FormEvent) => {
    event.preventDefault();
    if (!sessionToken || !reportTarget) return;

    setIsSubmittingReport(true);
    try {
      await createReport({
        sessionToken,
        category: reportCategory,
        details: reportDetails.trim() || undefined,
        ...(reportTarget.targetUserId
          ? { reportedUserId: reportTarget.targetUserId as never }
          : {}),
        ...(reportTarget.chatId ? { chatId: reportTarget.chatId as never } : {}),
        ...(reportTarget.messageId ? { messageId: reportTarget.messageId as never } : {}),
        ...(reportTarget.storyId ? { storyId: reportTarget.storyId as never } : {}),
      });
      setReportTarget(null);
      setReportDetails("");
      SoundManager.playSuccess();
      toast.success("Report submitted for review.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not submit report.");
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const handleBlockUser = async (profile: UserProfile) => {
    if (!sessionToken) return;
    const displayName = getDisplayName(profile);
    const confirmed = window.confirm(
      `Block ${displayName}? They will be removed from your friends, hidden from search, and prevented from messaging or calling you.`
    );
    if (!confirmed) return;

    setBlockingUserId(profile.id);
    try {
      await blockUser({ sessionToken, blockedUserId: profile.id as never });
      if (currentCounterpart?.id === profile.id) {
        setSelectedChatId(null);
        setIsMobileThreadOpen(false);
        setIsContactSheetOpen(false);
        setActiveThreadMessageId(null);
      }
      if (selectedFriendId === profile.id) {
        setSelectedFriendId(null);
      }
      SoundManager.playSuccess();
      toast.success(`${displayName} blocked.`);
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not block this person.");
    } finally {
      setBlockingUserId(null);
    }
  };

  const handleUnblockUser = async (blockedUserId: string) => {
    if (!sessionToken) return;
    try {
      await unblockUser({ sessionToken, blockedUserId: blockedUserId as never });
      SoundManager.playSuccess();
      toast.success("Contact unblocked.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not unblock this contact.");
    }
  };

  const updateSoundPreferences = (updater: (current: SoundPreferences) => SoundPreferences) => {
    setSoundPreferencesState((current) => {
      const next = updater(current);
      setSoundPreferences(next);
      return next;
    });
  };

  const handleCustomToneUpload = async (
    event: ChangeEvent<HTMLInputElement>,
    type: "notification" | "ringtone"
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await readFileAsDataUrl(file);
      updateSoundPreferences((current) =>
        type === "notification"
          ? {
              ...current,
              notificationTone: "custom",
              customNotificationToneName: file.name,
              customNotificationToneDataUrl: dataUrl,
            }
          : {
              ...current,
              ringtoneTone: "custom",
              customRingtoneName: file.name,
              customRingtoneDataUrl: dataUrl,
            }
      );
      SoundManager.playSuccess();
      if (type === "notification") {
        SoundManager.previewNotificationTone();
      } else {
        SoundManager.previewRingtoneTone();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load custom tone.");
      SoundManager.playError();
    } finally {
      event.target.value = "";
    }
  };

  const handleCreateGroup = async () => {
    if (!sessionToken) return;
    if (groupTargets.length < 2) {
      toast.error("Pick at least two people for a group.");
      return;
    }

    try {
      const result = await createGroup({
        sessionToken,
        name: groupName,
        participantIds: groupTargets as never[],
      });
      setGroupName("");
      setGroupTargets([]);
      setSelectedChatId(result.chatId);
      setActiveTab("chats");
      SoundManager.playSuccess();
      toast.success("Group created.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create group");
    }
  };

  const resetVoiceNoteDraft = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    setVoiceNoteUrl("");
    setVoiceNoteDuration(null);
    setVoiceNoteWaveform(null);
    setAttachmentMediaAssetId(null);
    setAttachmentStorageId(null);
    setAttachmentMimeType(null);
    setAttachmentUrl("");
    setAttachmentFileName("");
    setAttachmentFileSize(undefined);
    resetTransferState(setVoiceUploadState);
    if (messageType === "audio") {
      setMessageType("text");
    }
  };

  const handleAttachmentUpload = async (rawFile: File) => {
    if (!selectedChatId || !user) return;

    const inferredMessageType: MessageRecord["messageType"] = rawFile.type.startsWith("image/")
      ? "image"
      : rawFile.type.startsWith("video/")
        ? "video"
        : "file";

    setIsUploadingAttachment(true);
    setAttachmentUploadState({
      status: "preparing",
      progress: 1,
      attempt: 1,
      fileName: rawFile.name,
    });
    try {
      const file = inferredMessageType === "image"
        ? await compressImageFile(rawFile, { maxDimension: 1600, quality: 0.82 })
        : rawFile;
      const asset = await uploadFileToSupabaseStorage(file, setAttachmentUploadState, {
        purpose: "message",
        chatId: selectedChatId,
        mediaKind: inferredMessageType,
      });
      setMessageType(inferredMessageType);
      setAttachmentMediaAssetId(asset.mediaAssetId);
      setAttachmentStorageId(asset.storageId);
      setAttachmentUrl(asset.fileUrl ?? "");
      setAttachmentMimeType(file.type || null);
      setAttachmentFileName(file.name);
      setAttachmentFileSize(file.size);
      await cacheMediaLocally(
        {
          id: `draft-${Date.now()}`,
          chatId: selectedChatId,
          senderId: user.id,
          clientSendId: null,
          mediaAssetId: asset.mediaAssetId,
          content: "",
          messageType: inferredMessageType,
          gamePayload: null,
          attachmentUrl: asset.fileUrl ?? "",
          thumbnailUrl: asset.thumbnailUrl ?? null,
          mediaScanStatus: null,
          mediaTranscodeStatus: null,
          mediaThumbnailStatus: asset.thumbnailUrl ? "ready" : null,
          mediaProcessingStatus: null,
          mediaProcessingDetails: null,
          attachmentMimeType: file.type || null,
          attachmentDeletedAt: null,
          fileName: file.name,
          fileSize: file.size,
          audioTranscription: null,
          audioWaveform: null,
          screenEffect: null,
          replyToMessageId: null,
          editedAt: null,
          editCount: 0,
          forwardedFromMessageId: null,
          expiresAt: null,
          sharedContact: null,
          pollOptions: [],
          reactions: [],
          replyPreview: null,
          status: "sent",
          createdAt: Date.now(),
          sender: user,
        },
        file
      );
      toast.success(
        `${inferredMessageType[0].toUpperCase()}${inferredMessageType.slice(1)} ready to send.`
      );
      SoundManager.playFileUpload();
    } catch (error) {
      SoundManager.playError();
      setAttachmentUploadState({
        status: "failed",
        progress: 0,
        attempt: attachmentUploadState.attempt || 1,
        fileName: file.name,
        error: getErrorMessage(error, "Could not upload file"),
      });
      toast.error(getErrorMessage(error, "Could not upload file"));
    } finally {
      setIsUploadingAttachment(false);
    }
  };

  const handleOpenAttachmentPicker = () => {
    if (!selectedChatId || isUploadingAttachment) return;
    attachmentInputRef.current?.click();
  };

  const handleCaptureCameraMessage = async (file: File) => {
    await handleAttachmentUpload(file);
    SoundManager.playModalClose();
    setIsCameraEffectsOpen(false);
  };

  const handleCloseActiveChat = () => {
    setIsMobileThreadOpen(false);
    setSelectedChatId(null);
    setIsChatSettingsOpen(false);
    setActiveThreadMessageId(null);
    setIsChatSearchOpen(false);
    setReplyingTo(null);
    setForwardingMessage(null);
    setEditingMessage(null);
    setEditDraft("");
    SoundManager.playModalClose();
    setIsCameraEffectsOpen(false);
  };

  const handleStoryMediaUpload = async (rawFile: File) => {
    if (!user) return;

    setIsUploadingStoryMedia(true);
    setStoryUploadState({
      status: "preparing",
      progress: 1,
      attempt: 1,
      fileName: rawFile.name,
    });
    try {
      const file = rawFile.type.startsWith("image/")
        ? await compressImageFile(rawFile, { maxDimension: 1600, quality: 0.82 })
        : rawFile;
      const asset = await uploadFileToSupabaseStorage(file, setStoryUploadState, {
        purpose: "story",
        mediaKind: file.type.startsWith("video/") ? "video" : "image",
      });
      setStoryMediaType(file.type.startsWith("video/") ? "video" : "image");
      setStoryMediaUrl(asset.fileUrl ?? "");
      setStoryMediaFileName(file.name);
      SoundManager.playFileUpload();
      toast.success("Story media uploaded.");
    } catch (error) {
      SoundManager.playError();
      setStoryUploadState({
        status: "failed",
        progress: 0,
        attempt: storyUploadState.attempt || 1,
        fileName: file.name,
        error: getErrorMessage(error, "Could not upload story media"),
      });
      toast.error(getErrorMessage(error, "Could not upload story media"));
    } finally {
      setIsUploadingStoryMedia(false);
    }
  };

  const handleAvatarUpload = async (rawFile: File) => {
    if (!user) return;

    setIsUploadingAvatar(true);
    try {
      const file = await compressImageFile(rawFile, { maxDimension: 512, quality: 0.84, minBytesToCompress: 60 * 1024 });
      const asset = await uploadFileToSupabaseStorage(file, undefined, {
        purpose: "avatar",
        mediaKind: "image",
      });
      setAvatarStorageId(asset.storageId);
      setProfileDraft((current) => ({
        ...current,
        avatarUrl: asset.fileUrl ?? current.avatarUrl,
      }));
      setAvatarFileName(file.name);
      SoundManager.playFileUpload();
      toast.success("Avatar uploaded.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not upload avatar");
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const uploadVoiceNote = async (blob: Blob) => {
    if (!selectedChatId) return;

    setIsUploadingVoiceNote(true);
    setVoiceUploadState({
      status: "preparing",
      progress: 1,
      attempt: 1,
      fileName: "voice note",
    });
    try {
      const waveform = await buildWaveformPeaks(blob, 48);
      const fileName = `voice-note-${Date.now()}.webm`;
      const voiceNoteFile = new File([blob], fileName, {
        type: blob.type || "audio/webm",
      });
      const asset = await uploadFileToSupabaseStorage(voiceNoteFile, setVoiceUploadState, {
        purpose: "message",
        chatId: selectedChatId,
        mediaKind: "audio",
      });

      const durationSeconds = voiceStartedAtRef.current
        ? Math.max(1, Math.round((Date.now() - voiceStartedAtRef.current) / 1000))
        : null;

      setMessageType("audio");
      setAttachmentMediaAssetId(asset.mediaAssetId);
      setAttachmentStorageId(asset.storageId);
      setVoiceNoteUrl(asset.fileUrl ?? "");
      setAttachmentMimeType(voiceNoteFile.type || null);
      setVoiceNoteDuration(durationSeconds);
      setVoiceNoteWaveform(waveform);
      setAttachmentFileName(fileName);
      setAttachmentFileSize(voiceNoteFile.size);
      setAttachmentUrl("");
      await cacheMediaLocally(
        {
          id: `draft-voice-${Date.now()}`,
          chatId: selectedChatId,
          senderId: user?.id ?? "",
          clientSendId: null,
          mediaAssetId: asset.mediaAssetId,
          content: "",
          messageType: "audio",
          gamePayload: null,
          attachmentUrl: asset.fileUrl ?? "",
          thumbnailUrl: null,
          mediaScanStatus: null,
          mediaTranscodeStatus: null,
          mediaThumbnailStatus: null,
          mediaProcessingStatus: null,
          mediaProcessingDetails: null,
          attachmentMimeType: voiceNoteFile.type || null,
          attachmentDeletedAt: null,
          fileName,
          fileSize: voiceNoteFile.size,
          audioTranscription: null,
          audioWaveform: waveform,
          screenEffect: null,
          replyToMessageId: null,
          editedAt: null,
          editCount: 0,
          forwardedFromMessageId: null,
          expiresAt: null,
          sharedContact: null,
          pollOptions: [],
          reactions: [],
          replyPreview: null,
          status: "sent",
          createdAt: Date.now(),
          sender: user ?? null,
        },
        voiceNoteFile
      );
      SoundManager.playFileUpload();
      toast.success("Voice note ready to send.");
    } catch (error) {
      SoundManager.playError();
      setVoiceUploadState({
        status: "failed",
        progress: 0,
        attempt: voiceUploadState.attempt || 1,
        fileName: "voice note",
        error: getErrorMessage(error, "Could not upload voice note"),
      });
      toast.error(getErrorMessage(error, "Could not upload voice note"));
    } finally {
      setIsUploadingVoiceNote(false);
      voiceStartedAtRef.current = null;
    }
  };

  const handleStartVoiceNote = async () => {
    if (isRecordingVoiceNote || isUploadingVoiceNote) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      voiceChunksRef.current = [];
      voiceStartedAtRef.current = Date.now();
      mediaRecorderRef.current = recorder;
      setIsRecordingVoiceNote(true);
      setMessageType("audio");
      setVoiceNoteUrl("");
      setVoiceNoteDuration(null);
      setVoiceNoteWaveform(null);
      setAttachmentUrl("");
      setAttachmentFileSize(undefined);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          voiceChunksRef.current.push(event.data);
        }
      };
      recorder.onstop = () => {
        setIsRecordingVoiceNote(false);
        const blob = new Blob(voiceChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        voiceChunksRef.current = [];
        stream.getTracks().forEach((track) => track.stop());
        if (blob.size > 0) {
          void uploadVoiceNote(blob);
        } else {
          voiceStartedAtRef.current = null;
        }
      };

      recorder.start();
    } catch (error) {
      setIsRecordingVoiceNote(false);
      toast.error(error instanceof Error ? error.message : "Microphone access failed");
    }
  };

  const handleStopVoiceNote = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const submitCurrentMessage = async () => {
    if (editingMessage) {
      await handleSaveEditedMessage();
      return;
    }
    if (!sessionToken || !selectedChatId) return;

    const trimmedText = messageText.trim();
    const trimmedAttachment = attachmentUrl.trim();
    const isLinkMessage =
      messageType === "location" ||
      messageType === "youtube";
    let content = isLinkMessage ? trimmedAttachment || trimmedText : trimmedText;
    const screenEffect = messageType === "text" ? detectScreenEffect(content) : null;
    const attachment =
      messageType === "audio"
        ? voiceNoteUrl || trimmedAttachment || undefined
          : isLinkMessage
          ? undefined
          : trimmedAttachment || undefined;
    const pollOptions =
      messageType === "poll"
        ? pollDraft
            .split("\n")
            .map((option) => option.trim())
            .filter(Boolean)
        : undefined;

    if (
      !content.trim() &&
      !attachment &&
      !sharedContactUserId &&
      messageType !== "game"
    ) {
      toast.error("Add a message or attachment before sending.");
      return;
    }
    if (
      ["image", "video", "audio", "file"].includes(messageType) &&
      !attachment &&
      !attachmentStorageId
    ) {
      toast.error("Upload a file before sending this item.");
      return;
    }
    if (messageType === "poll" && (pollOptions ?? []).length < 2) {
      toast.error("Add at least two poll options.");
      return;
    }

    const clientSendId = createClientSendId(user.id);
    const buildPayload = (finalContent: string): OutboxMessagePayload => ({
      chatId: selectedChatId,
      content: finalContent,
      messageType,
      mediaAssetId: attachmentMediaAssetId ?? undefined,
      attachmentStorageId: attachmentStorageId ?? undefined,
      attachmentUrl: attachment,
      attachmentMimeType: attachmentMimeType ?? undefined,
      fileName:
        attachmentFileName ||
        (attachment ? `${messageType}-asset` : undefined),
      fileSize: attachmentFileSize,
      audioTranscription: undefined,
      audioWaveform: messageType === "audio" ? voiceNoteWaveform ?? undefined : undefined,
      screenEffect: screenEffect ?? undefined,
      replyToMessageId: replyingTo?.id,
      forwardedFromMessageId: forwardingMessage?.id,
      sharedContactUserId: sharedContactUserId || undefined,
      pollOptions,
      expiresInSeconds: disappearingSeconds || undefined,
    });
    let preparedPayload: OutboxMessagePayload | null = null;

    try {
      setMessageSendState({ status: "running", attempt: 1 });
      let moderationUnavailableError: unknown = null;
      if (isOnline && messageType === "text" && content) {
        let moderation: { blocked: boolean } | null = null;
        try {
          moderation = await retryAsync(
            () =>
              moderateMessageAction({
                apiUrl: import.meta.env.VITE_HUGGINGFACE_MODERATION_API_URL,
                text: content,
              }),
            {
              attempts: isOnline ? 2 : 1,
              onRetry: (attempt, error) =>
                setMessageSendState({
                  status: "retrying",
                  attempt,
                  error: getErrorMessage(error, "Message moderation is retrying."),
                }),
            }
          );
        } catch (error) {
          if (!isLikelyNetworkError(error)) {
            throw error;
          }
          moderationUnavailableError = error;
        }
        if (moderation?.blocked) {
          setMessageSendState({ status: "idle", attempt: 0 });
          toast.error("That message looks too toxic to send. Please soften the wording.");
          return;
        }
      }

      if (
        currentSettings.encryptionEnabled &&
        encryptionReady &&
        messageType === "text" &&
        content
      ) {
        const privateKey = await getEncryptionPrivateKey();
        if (privateKey && currentChat) {
          content = await encryptMessageForParticipants({
            plaintext: content,
            senderId: user.id,
            senderPrivateKey: privateKey,
            recipients: currentChat.participants
              .map((participant) => ({
                userId: participant.user.id,
                publicKey: participant.user.publicKey,
              }))
              .filter((participant) => participant.publicKey),
          });
        }
      }
      const payload = buildPayload(content);
      preparedPayload = payload;

      if (!isOnline || moderationUnavailableError) {
        await enqueueMessageForRetry(
          payload,
          clientSendId,
          moderationUnavailableError
            ? getErrorMessage(moderationUnavailableError, "Moderation is waiting for connection.")
            : undefined
        );
        toast.success("Message queued. It will send automatically when the connection is ready.");
        return;
      }

      await retryAsync(
        async () => {
          const result = (await sendMessage(
            buildSendMessageArgs(sessionToken, { clientSendId, payload })
          )) as SendMessageResult;
          requireSuccessfulSendResult(result);
        },
        {
          onRetry: (attempt, error) =>
            setMessageSendState({
              status: "retrying",
              attempt,
              error: getErrorMessage(error, "Retrying message send."),
            }),
        }
      );
      await retryAsync(
        () => markRead({ sessionToken, chatId: selectedChatId as never }),
        { attempts: 2 }
      );
      resetComposer();
      void setTyping({ sessionToken, chatId: selectedChatId as never, isTyping: false });
      setMessageSendState({ status: "succeeded", attempt: 1 });
      setLastFailedMessageSubmitter(null);
      SoundManager.playMessageSent();
    } catch (error) {
      const errorMessage = getErrorMessage(error, "Could not send message");
      if (preparedPayload && isLikelyNetworkError(error)) {
        await enqueueMessageForRetry(preparedPayload, clientSendId, errorMessage);
        toast.success("Connection dropped. Message queued for background retry.");
        return;
      }
      captureAppException(error, {
        source: "message_send",
        chatId: selectedChatId,
        messageType: preparedPayload?.messageType ?? outgoingMessageType,
      });
      const retrySubmitter = async () => submitCurrentMessage();
      setLastFailedMessageSubmitter(() => retrySubmitter);
      setMessageSendState({
        status: "failed",
        attempt: messageSendState.attempt || 1,
        error: errorMessage,
      });
      SoundManager.playError();
      toast.error(errorMessage);
    }
  };

  const handleSendMessage = async (event: FormEvent) => {
    event.preventDefault();
    await submitCurrentMessage();
  };

  const handleSummarizeCatchUp = async () => {
    if (!sessionToken || !selectedChatId) return;
    setIsSummarizingCatchUp(true);
    try {
      const result = await summarizeCatchUpAction({
        sessionToken,
        chatId: selectedChatId as never,
        limit: 50,
        apiUrl: import.meta.env.VITE_HUGGINGFACE_SUMMARY_API_URL,
      });
      setCatchUpSummary(result.bullets);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not summarize the chat");
    } finally {
      setIsSummarizingCatchUp(false);
    }
  };

  const handleTyping = (value: string) => {
    if (messageSendState.status === "failed" || messageSendState.status === "blocked-offline") {
      setMessageSendState({ status: "idle", attempt: 0 });
      setLastFailedMessageSubmitter(null);
    }
    if (editingMessage) {
      setEditDraft(value);
      return;
    }
    setMessageText(value);
    if (!sessionToken || !selectedChatId) return;
    emitTypingState({
      chatId: selectedChatId,
      sessionToken,
      user,
      isTyping: value.trim().length > 0,
    });
    void setTyping({
      sessionToken,
      chatId: selectedChatId as never,
      isTyping: value.trim().length > 0,
    });
  };

  const handleInsertComposerEmoji = (emoji: string) => {
    const input = messageComposerRef.current;
    const start = input?.selectionStart ?? messageText.length;
    const end = input?.selectionEnd ?? messageText.length;
    const nextValue = `${messageText.slice(0, start)}${emoji}${messageText.slice(end)}`;
    handleTyping(nextValue);
    setShowComposerEmojiPicker(false);
    window.setTimeout(() => {
      if (!input) return;
      const nextCursor = start + emoji.length;
      input.focus();
      input.setSelectionRange(nextCursor, nextCursor);
    }, 0);
  };

  const handleEnhanceBio = async () => {
    if (!profileDraft.displayName.trim()) {
      toast.error("Add your name before enhancing your bio.");
      return;
    }

    const currentAbout = profileDraft.bio || profileDraft.statusMessage;
    setIsEnhancingBio(true);
    try {
      const result = await enhanceBioAction({
        displayName: profileDraft.displayName,
        statusMessage: currentAbout,
        bio: currentAbout,
        apiUrl: import.meta.env.VITE_HUGGINGFACE_BIO_API_URL,
      });
      setProfileDraft((current) => ({ ...current, bio: result.bio, statusMessage: result.bio }));
      toast.success("Bio refreshed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not enhance bio");
    } finally {
      setIsEnhancingBio(false);
    }
  };

  const handleMessageTypeChange = (nextType: MessageRecord["messageType"]) => {
    if (nextType !== "audio" && mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    setMessageType(nextType);
    if (nextType !== "audio") {
      setVoiceNoteUrl("");
      setVoiceNoteDuration(null);
      setVoiceNoteWaveform(null);
    }
    if (["text", "image", "video", "file", "audio"].includes(nextType)) {
      setAttachmentMediaAssetId(null);
      setAttachmentStorageId(null);
      setAttachmentMimeType(null);
      setAttachmentUrl("");
      setAttachmentFileName("");
      setAttachmentFileSize(undefined);
    }
  };

  const handleForwardMessage = (message: MessageRecord) => {
    setForwardingMessage(message);
    setReplyingTo(null);
    setMessageType(message.messageType);
    setAttachmentMediaAssetId(null);
    setAttachmentStorageId(null);
    setMessageText(message.content);
    setAttachmentUrl(message.attachmentUrl);
    setAttachmentMimeType(message.attachmentMimeType);
    setAttachmentFileName(message.fileName);
    setAttachmentFileSize(message.fileSize || undefined);
    setVoiceNoteUrl(message.messageType === "audio" ? message.attachmentUrl : "");
    setVoiceNoteDuration(null);
    setVoiceNoteWaveform(message.messageType === "audio" ? message.audioWaveform : null);
    setSharedContactUserId(message.sharedContact?.id ?? "");
    if (message.messageType === "poll") {
      setPollDraft(message.pollOptions.map((option) => option.label).join("\n"));
    }
  };

  const handleReplyMessage = (message: MessageRecord) => {
    setReplyingTo(message);
    setForwardingMessage(null);
    setEditingMessage(null);
    setEditDraft("");
  };

  const handleOpenThread = (message: MessageRecord) => {
    setActiveThreadMessageId(message.replyToMessageId || message.id);
  };

  const handleBeginEditMessage = (message: MessageRecord) => {
    setEditingMessage(message);
    setEditDraft(message.content);
    setReplyingTo(null);
    setForwardingMessage(null);
    setMessageType("text");
    setAttachmentStorageId(null);
    setAttachmentMimeType(null);
    setAttachmentUrl("");
    setAttachmentFileName("");
    setAttachmentFileSize(undefined);
    setVoiceNoteUrl("");
    setVoiceNoteDuration(null);
    setVoiceNoteWaveform(null);
    window.setTimeout(() => messageComposerRef.current?.focus(), 0);
  };

  const handleSaveEditedMessage = async () => {
    if (!sessionToken || !editingMessage) return;
    try {
      await editMessage({
        sessionToken,
        messageId: editingMessage.id as never,
        content: editDraft,
      });
      toast.success("Message updated.");
      setEditingMessage(null);
      setEditDraft("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not edit message");
    }
  };

  const handleQuickReaction = async (messageId: string, emoji: string) => {
    if (!sessionToken) return;
    try {
      await reactToMessage({ sessionToken, messageId: messageId as never, emoji });
      SoundManager.playEmojiReaction();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add reaction");
    }
  };

  const handlePollVote = async (messageId: string, optionId: string) => {
    if (!sessionToken) return;
    try {
      await voteOnPoll({ sessionToken, messageId: messageId as never, optionId });
      SoundManager.playUIClick();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not record vote");
    }
  };

  const handleSaveMediaRoom = async () => {
    if (!sessionToken || !selectedChatId) return;
    const normalizedUrl =
      mediaRoomType === "canvas" ? mediaRoomUrl.trim() || "canvas://shared" : mediaRoomUrl.trim();
    if (!normalizedUrl) return;
    try {
      await retryAsync(() =>
        syncMediaRoom({
          sessionToken,
          chatId: selectedChatId as never,
          currentMediaUrl: normalizedUrl,
          mediaType: mediaRoomType,
          playbackState: "paused",
          timestamp: 0,
        } as never)
      );
      toast.success("Synced room updated.");
      SoundManager.playSuccess();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update media room");
    }
  };

  const handleOpenYouTubePicker = () => {
    if (!user.youtubeConnected) {
      SoundManager.playWarning();
      toast.error("Connect YouTube first from Settings > Connections.");
      return;
    }
    SoundManager.playModalOpen();
    setIsYouTubePickerOpen(true);
  };

  const handleShareYouTubeItem = async (item: YouTubeLibraryItem) => {
    if (!sessionToken || !selectedChatId) return;

    try {
      await retryAsync(() =>
        syncMediaRoom({
          sessionToken,
          chatId: selectedChatId as never,
          currentMediaUrl: buildYouTubeShareUrl(item),
          mediaType: "youtube",
          playbackState: "playing",
          timestamp: 0,
        } as never)
      );
      setMediaRoomType("youtube");
      setMediaRoomUrl(buildYouTubeShareUrl(item));
      SoundManager.playMediaLaunch();
      setIsYouTubePickerOpen(false);
      toast.success("YouTube media launched to the room.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not share YouTube media");
    }
  };

  const handleOpenChat = (chatId: string) => {
    setSelectedChatId(chatId);
    setActiveTab("chats");
    setIsMobileThreadOpen(true);
  };

  const handleUpdateCurrentChatPreferences = async (
    patch: {
      themeId?: string;
      backgroundImageStorageId?: string | null;
      notificationTone?: string | null;
      ringtoneTone?: string | null;
      isArchived?: boolean;
      isLocked?: boolean;
      isPinned?: boolean;
    }
  ) => {
    if (!sessionToken || !selectedChatId) return;
    await updateChatPreferences({
      sessionToken,
      chatId: selectedChatId as never,
      patch: patch as never,
    });
  };

  const handleUnlockCurrentChat = () => {
    if (!selectedChatId) return;
    setSessionUnlockedChatIds((current) =>
      current.includes(selectedChatId) ? current : [...current, selectedChatId]
    );
    SoundManager.playSuccess();
  };

  const handleChatThemeChange = async (themeId: ChatThemeId) => {
    try {
      await handleUpdateCurrentChatPreferences({ themeId });
      SoundManager.playUIClick();
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not change chat theme");
    }
  };

  const handleChatBackgroundUpload = async (file: File) => {
    try {
      const asset = await uploadFileToSupabaseStorage(file, undefined, {
        purpose: "chat_background",
        chatId: selectedChatId ?? undefined,
        mediaKind: "image",
      });
      await handleUpdateCurrentChatPreferences({
        backgroundImageStorageId: asset.storageId,
      });
      SoundManager.playFileUpload();
      toast.success("Chat background updated.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not update chat background");
    }
  };

  const handleClearChatBackground = async () => {
    try {
      await handleUpdateCurrentChatPreferences({ backgroundImageStorageId: null });
      SoundManager.playUIClick();
      toast.success("Chat background removed.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not remove chat background");
    }
  };

  const handleCurrentChatNotificationToneChange = async (
    tone: BuiltInNotificationToneId | null
  ) => {
    try {
      await handleUpdateCurrentChatPreferences({ notificationTone: tone });
      if (tone) {
        SoundManager.previewNotificationTone(tone);
      }
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not update notification tone");
    }
  };

  const handleCurrentChatRingtoneChange = async (tone: BuiltInRingtoneId | null) => {
    try {
      await handleUpdateCurrentChatPreferences({ ringtoneTone: tone });
      if (tone) {
        SoundManager.previewRingtoneTone(tone);
      }
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not update ringtone");
    }
  };

  const handleArchiveCurrentChat = async (nextValue: boolean) => {
    try {
      await handleUpdateCurrentChatPreferences({ isArchived: nextValue });
      SoundManager.playUIClick();
      toast.success(nextValue ? "Chat archived." : "Chat moved back to active chats.");
      setShowArchivedChats(nextValue);
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not update chat archive");
    }
  };

  const handleLockCurrentChat = async (nextValue: boolean) => {
    try {
      await handleUpdateCurrentChatPreferences({ isLocked: nextValue });
      setSessionUnlockedChatIds((current) =>
        nextValue && selectedChatId ? current.filter((chatId) => chatId !== selectedChatId) : current
      );
      SoundManager.playUIClick();
      toast.success(nextValue ? "Chat locked." : "Chat unlocked.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not update chat lock");
    }
  };

  const handlePinCurrentChat = async (nextValue: boolean) => {
    try {
      await handleUpdateCurrentChatPreferences({ isPinned: nextValue });
      SoundManager.playUIClick();
      toast.success(nextValue ? "Chat pinned." : "Chat unpinned.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not update chat pin");
    }
  };

  const handleToggleStarMessage = async (message: MessageRecord) => {
    if (!sessionToken) return;
    try {
      const result = await toggleStarMessage({
        sessionToken,
        chatId: message.chatId as never,
        messageId: message.id as never,
      });
      SoundManager.playUIClick();
      toast.success(result.starred ? "Message starred." : "Message unstarred.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not update starred message");
    }
  };

  const handlePickSticker = (emoji: string) => {
    setMessageType("sticker");
    setMessageText(emoji);
    setShowStickerGifPicker(false);
    setShowComposerEmojiPicker(false);
    SoundManager.playUIClick();
  };

  const handlePickGif = (url: string) => {
    setMessageType("gif");
    setMessageText(url);
    setShowStickerGifPicker(false);
    setShowComposerEmojiPicker(false);
    SoundManager.playUIClick();
  };

  const handleStartCall = async (mode: "voice" | "video", chatId = selectedChatId) => {
    if (!sessionToken || !chatId) return;
    if (!isOnline) {
      const retryStarter = async () => handleStartCall(mode, chatId);
      setLastFailedCallStarter(() => retryStarter);
      setCallStartState({
        status: "blocked-offline",
        attempt: 0,
        error: "You are offline. Reconnect and retry the call.",
      });
      SoundManager.playWarning();
      return;
    }
    try {
      setCallStartState({ status: "running", attempt: 1 });
      setSelectedChatId(chatId);
      await retryAsync(
        () => startCall({ sessionToken, chatId: chatId as never, mode } as never),
        {
          onRetry: (attempt, error) =>
            setCallStartState({
              status: "retrying",
              attempt,
              error: getErrorMessage(error, "Retrying call setup."),
            }),
        }
      );
      const targetChat = (chats ?? []).find((item) => item.id === chatId) ?? null;
      const targetRingtone =
        (targetChat?.preferences?.ringtoneTone as BuiltInRingtoneId | null) ??
        soundPreferences.ringtoneTone;
      SoundManager.playCallOutgoingTone(targetRingtone);
      setCallStartState({ status: "succeeded", attempt: 1 });
      setLastFailedCallStarter(null);
      toast.success(`${mode === "voice" ? "Voice" : "Video"} call started.`);
    } catch (error) {
      const errorMessage = getErrorMessage(error, "Could not start call");
      const retryStarter = async () => handleStartCall(mode, chatId);
      setLastFailedCallStarter(() => retryStarter);
      setCallStartState({
        status: "failed",
        attempt: callStartState.attempt || 1,
        error: errorMessage,
      });
      toast.error(errorMessage);
    }
  };

  const handleSendFriendRequest = async (targetUserId: string) => {
    if (!sessionToken) return;
    try {
      await sendFriendRequest({ sessionToken, targetUserId: targetUserId as never });
      SoundManager.playFriendRequestSent();
      toast.success("Friend request sent.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not send request");
    }
  };

  const handleAcceptFriendRequest = async (requestId: string) => {
    if (!sessionToken) return;
    try {
      await acceptFriendRequest({ sessionToken, requestId: requestId as never });
      SoundManager.playFriendAccepted();
      toast.success("Friend request accepted.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not accept request");
    }
  };

  const handleRejectFriendRequest = async (requestId: string) => {
    if (!sessionToken) return;
    try {
      await rejectFriendRequest({ sessionToken, requestId: requestId as never });
      SoundManager.playFriendDeclined();
      toast.success("Friend request declined.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not decline request");
    }
  };

  const handleRemoveFriend = async (friendId: string) => {
    if (!sessionToken) return;
    try {
      await removeFriend({ sessionToken, friendId: friendId as never });
      SoundManager.playFriendDeclined();
      toast.success("Friend removed.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not remove friend");
    }
  };

  const handlePublishStoryLayout = async (layout: StoryRecord["layout"]) => {
    if (!sessionToken) return;
    setIsPublishingStory(true);
    try {
      await createStory({
        sessionToken,
        mediaUrl: storyMediaUrl.trim(),
        mediaType: storyMediaType,
        caption: caption.trim() || undefined,
        audienceMode: storyAudienceMode,
        audienceUserIds: storyAudienceMode === "contacts" ? undefined : (storyAudienceUserIds as never),
        layout: layout ?? undefined,
      });
      setStoryMediaUrl("");
      setStoryMediaFileName("");
      setCaption("");
      setStoryMediaType("image");
      setStoryAudienceMode("contacts");
      setStoryAudienceUserIds([]);
      setIsStoryStudioOpen(false);
      SoundManager.playPop();
      toast.success("Story posted.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not post story");
    } finally {
      setIsPublishingStory(false);
    }
  };

  const handleDiscardStoryDraft = () => {
    setStoryMediaUrl("");
    setStoryMediaFileName("");
    setCaption("");
    setStoryMediaType("image");
    setStoryAudienceMode("contacts");
    setStoryAudienceUserIds([]);
    resetTransferState(setStoryUploadState);
    setIsStoryStudioOpen(false);
    SoundManager.playModalClose();
    toast.success("Story draft discarded.");
  };

  const handleSyncInlineMedia = async ({
    url,
    mediaType,
    playbackState,
  }: {
    url: string;
    mediaType: "youtube";
    playbackState: "playing" | "paused";
  }) => {
    if (!sessionToken || !selectedChatId) return;
    try {
      await retryAsync(() =>
        syncMediaRoom({
          sessionToken,
          chatId: selectedChatId as never,
          currentMediaUrl: url,
          mediaType,
          playbackState,
          timestamp:
            mediaRoom?.currentMediaUrl === url && mediaRoom.mediaType === mediaType
              ? mediaRoom.timestamp
              : 0,
        } as never)
      );
      setMediaRoomType(mediaType);
      setMediaRoomUrl(url);
      SoundManager.playSuccess();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sync media");
    }
  };

  const handleSettingsToggle = async (key: keyof UserSettings) => {
    if (!sessionToken) return;
    try {
      const nextValue = !currentSettings[key];
      await updateSettings({
        sessionToken,
        patch: {
          [key]: nextValue,
        },
      });
      if (typeof nextValue === "boolean") {
        if (nextValue) {
          SoundManager.playToggleOn();
        } else {
          SoundManager.playToggleOff();
        }
      } else {
        SoundManager.playUIClick();
      }
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not update settings");
    }
  };

  const handleProfileSave = async (event: FormEvent) => {
    event.preventDefault();
    const form = event.currentTarget instanceof HTMLFormElement ? event.currentTarget : null;
    const formData = form ? new FormData(form) : null;
    const displayName = String(formData?.get("displayName") ?? profileDraft.displayName);
    const about = String(formData?.get("about") ?? profileDraft.bio).trim();
    try {
      await updateProfile({
        displayName,
        bio: about,
        avatarUrl: profileDraft.avatarUrl,
        avatarStorageId: avatarStorageId ? (avatarStorageId as never) : undefined,
        language: profileDraft.language,
        statusMessage: about,
        accentColor: profileDraft.accentColor,
        theme,
      });
      SoundManager.playSuccess();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save profile");
    }
  };

  const handleContactInfoOpen = () => {
    if (!currentCounterpart) return;
    setIsContactSheetOpen(true);
  };

  const handleChatBackupToggle = () => {
    setChatCacheEnabled((current) => !current);
    SoundManager.playUIClick();
  };

  const handleVerifyCurrentDevice = async () => {
    if (!sessionToken || !currentDeviceId) return;
    try {
      await verifyCurrentDevice({ sessionToken, deviceId: currentDeviceId });
      SoundManager.playSuccess();
      toast.success("This device key is verified.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not verify this device.");
    }
  };

  const handleRevokeDeviceKey = async (deviceId: string) => {
    if (!sessionToken) return;
    if (deviceId === currentDeviceId) {
      toast.error("You cannot revoke the device you are currently using.");
      return;
    }
    try {
      await revokeDeviceKey({ sessionToken, deviceId });
      SoundManager.playSuccess();
      toast.success("Device key revoked.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not revoke device key.");
    }
  };

  const handleVerifyCurrentContactKey = async () => {
    if (!sessionToken || !currentCounterpart || !currentCounterpartFingerprint || !currentSecurityCode) {
      toast.error("Security code is not available yet.");
      return;
    }

    try {
      await verifyContactKey({
        sessionToken,
        targetUserId: currentCounterpart.id as never,
        targetPublicKeyFingerprint: currentCounterpartFingerprint,
        securityCode: currentSecurityCode,
        verificationMechanism: SECURITY_CODE_MECHANISM,
        securityCodeVersion: SECURITY_CODE_VERSION,
        ...(currentDeviceId ? { verifiedDeviceId: currentDeviceId } : {}),
      });
      SoundManager.playSuccess();
      toast.success(`${getDisplayName(currentCounterpart)} security code verified.`);
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not verify contact key.");
    }
  };

  const handleBackupChatsToDrive = async () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) {
      toast.error("Add VITE_GOOGLE_CLIENT_ID to enable Google Drive backups.");
      return;
    }
    if (!user) return;
    if (backupPassphrase.trim().length < 12) {
      toast.error("Use a backup passphrase with at least 12 characters.");
      return;
    }

    setIsBackingUpChats(true);
    try {
      if (chatCacheEnabled && currentChat && currentMessages.length > 0) {
        await saveChatToSessionCache({
          userId: user.id,
          chat: currentChat,
          messages: currentMessages,
        });
      }

      const snapshot = await readChatCacheSnapshot(user.id);
      if (Object.keys(snapshot).length === 0) {
        toast.error("Open at least one chat in this session before creating a backup.");
        return;
      }

      const backupPayload = await exportPassphraseEncryptedChatBackup({
        userId: user.id,
        passphrase: backupPassphrase,
        deviceId: currentDeviceId || user.publicKeyDeviceId || "unknown-device",
        publicKeyFingerprint: currentFingerprint,
      });
      if (!backupPayload) {
        toast.error("Open at least one chat in this session before creating a backup.");
        return;
      }

      await uploadChatBackupToDrive({
        clientId,
        fileName: `convosphere-chat-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.encrypted.json`,
        content: backupPayload,
      });

      const backupAt = Date.now();
      setLastChatBackupAt(backupAt);
      setLastChatBackupAtState(backupAt);
      toast.success("Passphrase-encrypted backup uploaded to Google Drive.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not back up chats to Google Drive.");
    } finally {
      setIsBackingUpChats(false);
    }
  };

  const handleRetryLastMessage = () => {
    if (!lastFailedMessageSubmitter) return;
    void lastFailedMessageSubmitter();
  };

  const handleRetryLastCall = () => {
    if (!lastFailedCallStarter) return;
    void lastFailedCallStarter();
  };

  if (!user || !sessionToken) {
    return null;
  }

  return (
    <div className="convo-workspace app-dvh page-shell relative flex h-[100dvh] w-full overflow-hidden bg-app text-app">
      {(!isOnline ||
        pendingOutboxCount > 0 ||
        conflictedOutboxCount > 0 ||
        pendingMediaUploads.length > 0 ||
        isOutboxRetrying ||
        latestResendReceipt ||
        messageSendState.status === "failed" ||
        messageSendState.status === "blocked-offline" ||
        callStartState.status === "running" ||
        callStartState.status === "retrying" ||
        callStartState.status === "failed" ||
        callStartState.status === "blocked-offline") && (
        <div className="pointer-events-none absolute inset-x-3 top-3 z-[80] flex justify-center lg:left-20">
          <div className="pointer-events-auto flex max-w-xl flex-wrap items-center justify-center gap-2 rounded-lg border border-app bg-[var(--app-panel)]/95 px-3 py-2 text-xs text-app shadow-[0_10px_28px_rgba(17,24,39,0.10)]">
            <span className="font-semibold">
              {!isOnline
                ? "Offline mode"
                : conflictedOutboxCount > 0
                  ? "Outbox needs review"
                  : pendingMediaUploads.length > 0
                    ? "Media uploads resuming"
                  : pendingOutboxCount > 0 || isOutboxRetrying
                    ? "Outbox syncing"
                    : latestResendReceipt
                      ? "Resend receipt"
                      : "Connection needs attention"}
            </span>
            <span className="text-app-muted">
              {!isOnline
                ? pendingOutboxCount > 0
                  ? `${pendingOutboxCount} queued`
                  : pendingMediaUploads.length > 0
                    ? `${pendingMediaUploads.length} upload${pendingMediaUploads.length === 1 ? "" : "s"} paused`
                  : "Saved locally"
                : conflictedOutboxCount > 0
                  ? `${conflictedOutboxCount} blocked`
                  : pendingMediaUploads.length > 0
                    ? `${pendingMediaUploads.length} upload${pendingMediaUploads.length === 1 ? "" : "s"} saved`
                  : isOutboxRetrying
                    ? "Retrying..."
                    : pendingOutboxCount > 0
                      ? `${pendingOutboxCount} queued`
                      : latestResendReceipt
                        ? `Delivered ${formatDistanceToNowStrict(latestResendReceipt.sentAt, { addSuffix: true })}.`
                        : messageSendState.status === "failed"
                  ? messageSendState.error || "Message send failed."
                  : callStartState.status === "running"
                    ? "Starting call..."
                    : callStartState.status === "retrying"
                      ? `Retrying call ${callStartState.attempt}`
                      : callStartState.error || "Call setup failed."}
            </span>
            {pendingOutboxCount > 0 ? (
              <button
                type="button"
                onClick={() => void drainOfflineOutbox()}
                disabled={!isOnline || isOutboxRetrying}
                className="rounded-md bg-[var(--app-cyan)] px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-50"
              >
                Retry
              </button>
            ) : null}
            {lastFailedMessageSubmitter ? (
              <button
                type="button"
                onClick={handleRetryLastMessage}
                disabled={!isOnline || messageSendState.status === "running" || messageSendState.status === "retrying"}
                className="rounded-md bg-[var(--app-cyan)] px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-50"
              >
                Retry
              </button>
            ) : null}
            {lastFailedCallStarter ? (
              <button
                type="button"
                onClick={handleRetryLastCall}
                disabled={!isOnline || callStartState.status === "running" || callStartState.status === "retrying"}
                className="rounded-md border border-app bg-panel-soft px-3 py-1.5 text-xs font-semibold text-app transition hover:bg-[var(--app-panel)] disabled:opacity-50"
              >
                Retry call
              </button>
            ) : null}
          </div>
        </div>
      )}
      <DesktopRail
        activeTab={activeTab}
        missedCallCount={missedCallCount}
        theme={theme}
        user={user}
        minimizedGameIds={minimizedGameIds}
        onTabChange={handlePrimaryTabChange}
        onRestoreMinimizedGame={handleRestoreMinimizedGame}
        onProfileOpen={handleProfileOpen}
        onToggleTheme={toggleTheme}
      />
      <div className={cn(
        "relative box-border flex h-full min-h-0 flex-1 flex-col lg:p-0",
        (isMobileThreadOpen && activeTab === "chats") || selectedStory || (selectedFriend && activeTab === "friends") 
          ? "p-0" 
          : "pb-[5rem]"
      )}>
        <div className="min-h-0 flex-1 lg:py-0">
          <main className="h-full min-h-0">
              <motion.div
                key={activeTab}
                initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: shouldReduceMotion ? 0.01 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="h-full min-h-0"
              >
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center bg-app text-app-muted">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                }
              >
            {activeTab === "chats" && (
              <section className="flex h-full min-h-0 flex-col overflow-hidden bg-app xl:grid xl:grid-cols-[390px_minmax(0,1fr)]">
                <aside className="messenger-surface flex min-h-[320px] shrink-0 flex-col border-b-0 border-l-0 border-t-0 bg-panel-strong xl:min-h-0 xl:w-[340px] xl:border-r">
                  <header className="flex min-h-[72px] items-center justify-between border-b border-app px-5">
                    <div className="flex items-center gap-3">
                      <h2 className="font-display text-2xl font-semibold tracking-tight text-app">Chats</h2>
                      {archivedChats.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setShowArchivedChats((current) => !current)}
                          className={cn(
                            "rounded-md px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] transition",
                            showArchivedChats
                              ? "border border-[var(--app-cyan)]/20 bg-[var(--app-cyan)]/10 text-[var(--app-cyan)]"
                              : "border border-app bg-panel-soft text-app-muted hover:bg-[var(--app-panel)] hover:text-app"
                          )}
                        >
                          {showArchivedChats ? "Active" : `Archived ${archivedChats.length}`}
                        </button>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      aria-label="New chat"
                      title="New chat"
                      onClick={() => {
                        setActiveTab("friends");
                        setIsMobileAddFriendOpen(true);
                      }}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:translate-y-px"
                    >
                      <Plus className="h-4 w-4" />
                      <span>New chat</span>
                    </button>
                  </header>
                  <div className="shrink-0 px-4 py-3">
                    <div className="input-shell flex h-11 items-center gap-3 rounded-lg border border-app bg-panel-soft px-3.5 transition focus-within:border-primary/50 focus-within:bg-[var(--app-panel)] focus-within:ring-2 focus-within:ring-primary/15">
                    <Search className="h-4 w-4 text-app-muted" />
                    <input
                      value={chatSearch}
                      onChange={(event) => setChatSearch(event.target.value)}
                      placeholder="Search chats..."
                      className="w-full bg-transparent text-sm text-app outline-none placeholder:text-app-muted"
                    />
                    </div>
                    <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
                      {(["all", "unread", "groups"] as const).map((filter) => (
                        <button
                          key={filter}
                          type="button"
                          onClick={() => setChatFilter(filter)}
                          aria-pressed={chatFilter === filter}
                          className={cn(
                            "min-h-8 shrink-0 rounded-full border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:translate-y-px",
                            chatFilter === filter
                              ? "border-primary/25 bg-primary/12 text-primary"
                              : "border-app bg-transparent text-app-muted hover:bg-panel-soft hover:text-app"
                          )}
                        >
                          {filter[0].toUpperCase() + filter.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <VirtualizedChatList
                    items={displayedChats}
                    itemHeight={76}
                    className="flex-1 overflow-y-auto pb-24 scrollbar-thin lg:pb-0"
                    getKey={(chat) => chat.id}
                    emptyState={
                      chats === undefined ? (
                        <div className="space-y-2 px-4 py-4" aria-label="Loading chats">
                          {[1, 2, 3].map((row) => <div key={row} className="flex min-h-[64px] items-center gap-3 rounded-lg px-2"><span className="h-10 w-10 animate-pulse rounded-full bg-raised" /><span className="flex-1 space-y-2"><span className="block h-3 w-2/3 animate-pulse rounded bg-raised" /><span className="block h-2.5 w-1/2 animate-pulse rounded bg-raised" /></span></div>)}
                        </div>
                      ) : (
                        <div className="px-5 py-10 text-center text-sm text-app-muted">
                          {showArchivedChats
                            ? isSearchingChats
                              ? "No archived chats match this search."
                              : "No archived chats yet."
                            : isSearchingChats
                              ? "No active chats match this search."
                              : chatFilter === "unread"
                                ? "No unread chats."
                                : chatFilter === "groups"
                                  ? "No group chats yet."
                                  : "No chats yet."}
                        </div>
                      )
                    }
                    renderItem={(chat) => {
                      const counterpart =
                        !chat.isGroup &&
                        chat.participants.find((participant) => participant.userId !== user.id)?.user;
                      const title = chat.isGroup ? chat.name || "Untitled group" : getDisplayName(counterpart, "Direct chat");

                      return (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedChatId(chat.id);
                            setIsMobileThreadOpen(true);
                          }}
                          className={cn(
                            "messenger-row flex w-full items-center gap-3 px-4 py-3 text-left transition-[background-color,transform] hover:bg-panel-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary active:bg-raised",
                            selectedChatId === chat.id ? "messenger-row-active bg-primary/8" : ""
                          )}
                        >
                          <span className="relative shrink-0">
                            <Avatar user={counterpart || undefined} fallback={title} size="md" />
                            {counterpart?.isOnline ? <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[var(--app-panel-strong)] bg-primary" /> : null}
                          </span>
                          <div className="flex min-w-0 flex-1 flex-col justify-center overflow-hidden border-b border-border pb-3 pt-1">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex min-w-0 items-center gap-2">
                                <p className="truncate font-medium text-foreground">{title}</p>
                                {chat.preferences?.isLocked ? (
                                  <span className="rounded-full border border-border bg-raised px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                                    Locked
                                  </span>
                                ) : null}
                                {chat.preferences?.isPinned ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">
                                    <Pin className="h-3 w-3" />
                                    Pin
                                  </span>
                                ) : null}
                              </div>
                              <span className={cn("text-[11px]", chat.unreadCount > 0 ? "font-semibold text-primary" : "text-muted")}>
                                {formatDistanceToNowStrict(chat.lastMessageAt)}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-3">
                              <span className="truncate text-[13px] text-muted">
                                {chat.preferences?.isLocked
                                  ? "Locked chat"
                                  : chat.lastMessagePreview || "No messages yet"}
                              </span>
                              {chat.unreadCount > 0 && (
                                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
                                  {chat.unreadCount}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    }}
                  />
                </aside>

                <main className={cn("relative flex min-h-0 flex-col bg-app", isMobileThreadOpen ? "fixed inset-x-0 bottom-0 top-0 z-30 md:static" : "hidden md:flex xl:flex")}>
                  {currentChat ? (
                    <>
                      <div className="safe-top sticky top-0 z-10 border-b border-app bg-panel-strong px-4">
                        <div className="flex min-h-[60px] items-center gap-3 py-2">
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <button
                              type="button"
                              onClick={handleCloseActiveChat}
                              className="surface-frost inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-app-muted transition hover:text-app"
                              aria-label="Back to chats"
                            >
                              <ArrowLeft className="h-4.5 w-4.5" />
                            </button>
                            {currentCounterpart ? (
                              <Avatar user={currentCounterpart} fallback={getDisplayName(currentCounterpart)} size="sm" />
                            ) : null}
                            <div className="flex min-w-0 flex-col justify-center">
                              <h2 className="truncate text-[15px] font-semibold leading-5 text-app">
                                {currentChatTitle}
                              </h2>
                              <button
                                type="button"
                                onClick={handleContactInfoOpen}
                                disabled={!currentCounterpart}
                                className={cn(
                                  "truncate text-left text-xs leading-4 transition",
                                  currentCounterpart ? "text-app-muted hover:text-app" : "cursor-default text-app-muted"
                                )}
                              >
                                {typedUsers.length > 0
                                  ? `${typedUsers[0]} typing...`
                                  : currentChat.isGroup
                                    ? `${currentChat.participants.length} members`
                                    : "Click for contact info"}
                              </button>
                            </div>
                          </div>
                          <div className="ml-auto flex shrink-0 items-center gap-1 text-app-muted">
                            <button
                              type="button"
                              onClick={() => {
                                setIsChatSettingsOpen(true);
                                SoundManager.playModalOpen();
                              }}
                              className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-panel-soft hover:text-app", isChatSettingsOpen && "text-app")}
                              aria-label="Chat settings"
                              title="Chat settings"
                            >
                              <Settings2 className="h-5 w-5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleStartCall("voice")}
                              disabled={callStartState.status === "running" || callStartState.status === "retrying"}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-panel-soft hover:text-[var(--app-accent)] disabled:opacity-50"
                              aria-label="Start voice call"
                              title="Start voice call"
                            >
                              <PhoneCall className="h-5 w-5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleStartCall("video")}
                              disabled={callStartState.status === "running" || callStartState.status === "retrying"}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-panel-soft hover:text-[var(--app-accent)] disabled:opacity-50"
                              aria-label="Start video call"
                              title="Start video call"
                            >
                              <Video className="h-5 w-5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsChatSearchOpen((current) => !current)}
                              className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-panel-soft hover:text-app", isChatSearchOpen && "text-app")}
                              aria-label="Search in chat"
                              title="Search in chat"
                            >
                              <Search className="h-5 w-5" />
                            </button>
                          </div>
                        </div>
                        {isChatSearchOpen ? (
                          <div className="pb-3">
                            <div className="flex items-center gap-3 rounded-xl border border-app bg-panel-soft px-4 py-2 focus-within:bg-[var(--app-panel)] focus-within:ring-1 focus-within:ring-[var(--app-cyan)]/20">
                              <Search className="h-4 w-4 text-app-muted" />
                              <input
                                ref={chatSearchInputRef}
                                value={chatMessageSearch}
                                onChange={(event) => setChatMessageSearch(event.target.value)}
                                placeholder="Search in this chat"
                                className="w-full bg-transparent text-sm text-app outline-none placeholder:text-app-muted"
                              />
                              {chatMessageSearch ? (
                                <span className="text-[11px] uppercase tracking-[0.16em] text-app-muted">
                                  {visibleMessages.length} found
                                </span>
                              ) : null}
                            </div>
                            {serverSearchResults.length > 0 ? (
                              <div className="mt-2 max-h-44 overflow-y-auto rounded-xl border border-app bg-panel-soft p-2">
                                <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-app-muted">
                                  Server search
                                </p>
                                {serverSearchResults.map((result) => (
                                  <button
                                    key={result.id}
                                    type="button"
                                    onClick={() => setChatMessageSearch(result.content)}
                                    className="block w-full rounded-lg px-3 py-2 text-left text-sm transition hover:bg-[var(--app-panel)]"
                                  >
                                    <span className="block truncate text-app">{result.content || result.messageType}</span>
                                    <span className="mt-1 block text-[11px] text-app-muted">
                                      {result.senderName} Â· {formatDistanceToNowStrict(result.createdAt, { addSuffix: true })}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                      </div>

                      {isContactSheetOpen && currentCounterpart ? (
                        <div className="absolute inset-x-4 top-[4.8rem] z-20 border border-app bg-[var(--app-panel-strong)] p-5 text-app shadow-[var(--app-shadow)] xl:left-4 xl:right-auto xl:w-[22rem]">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3">
                              <Avatar user={currentCounterpart} fallback={getDisplayName(currentCounterpart)} size="md" />
                              <div>
                                <p className="text-lg font-semibold text-app">{getDisplayName(currentCounterpart)}</p>
                                <p className="text-sm text-app-muted">{currentCounterpart.email}</p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIsContactSheetOpen(false)}
                              className="text-app-muted transition hover:text-app"
                              aria-label="Close contact info"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                          <div className="mt-4 grid gap-3">
                            <div className="border border-app bg-panel-soft px-3 py-2">
                              <p className="text-[10px] uppercase tracking-[0.14em] text-app-muted">ConvoNumber</p>
                              <p className="mt-1 text-sm text-app">{currentCounterpart.virtualNumber}</p>
                            </div>
                            <div className="border border-app bg-[var(--app-panel)] px-3 py-2">
                              <p className="text-[10px] uppercase tracking-[0.14em] text-app-muted">About</p>
                              <p className="mt-1 text-sm leading-5 text-app">
                                {currentCounterpart.bio || currentCounterpart.statusMessage || "No contact note yet."}
                              </p>
                            </div>
                            <div className="border border-app bg-panel-soft px-3 py-2">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-[10px] uppercase tracking-[0.14em] text-app-muted">
                                    Security code
                                  </p>
                                  <p className="mt-1 text-xs leading-5 text-app">
                                    Compare with {getDisplayName(currentCounterpart)}.
                                  </p>
                                </div>
                                <span
                                  className={cn(
                                    "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em]",
                                    currentContactKeyStatus === "verified"
                                      ? "bg-primary/15 text-primary"
                                      : currentContactKeyStatus === "changed"
                                        ? "bg-accent text-accent-foreground"
                                        : "bg-[var(--app-accent)]/10 text-[var(--app-accent)]"
                                  )}
                                >
                                  {currentContactKeyStatus === "verified"
                                    ? "Verified"
                                    : currentContactKeyStatus === "changed"
                                      ? "Changed"
                                      : "Unverified"}
                                </span>
                              </div>
                              {currentSecurityCodeGroups.length > 0 ? (
                                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                                  {currentSecurityCodeGroups.map((group, index) => (
                                    <span
                                      key={`${group}-${index}`}
                                      className="border border-app bg-[var(--app-panel)] px-2 py-1.5 text-center font-mono text-xs font-semibold tracking-[0.08em] text-app"
                                    >
                                      {group}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <div className="mt-3 border border-dashed border-app bg-[var(--app-panel)] px-3 py-2 text-xs text-app-muted">
                                  Waiting for keys.
                                </div>
                              )}
                              <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                                <div className="border border-app bg-[var(--app-panel)] px-2.5 py-2">
                                  <p className="uppercase tracking-[0.12em] text-app-muted">Mechanism</p>
                                  <p className="mt-1 font-medium text-app">{currentVerificationMechanismLabel}</p>
                                </div>
                                <div className="border border-app bg-[var(--app-panel)] px-2.5 py-2">
                                  <p className="uppercase tracking-[0.12em] text-app-muted">Version</p>
                                  <p className="mt-1 font-medium text-app">{currentVerificationVersionLabel}</p>
                                </div>
                                <div className="border border-app bg-[var(--app-panel)] px-2.5 py-2 sm:col-span-2">
                                  <p className="uppercase tracking-[0.12em] text-app-muted">Fingerprint</p>
                                  <p className="mt-1 break-words font-mono text-[11px] leading-5 text-app">
                                    {formatKeyFingerprint(currentCounterpartFingerprint).slice(0, 79) || "No fingerprint"}
                                  </p>
                                </div>
                                {currentVerificationTimeLabel ? (
                                  <div className="border border-app bg-[var(--app-panel)] px-2.5 py-2 sm:col-span-2">
                                    <p className="uppercase tracking-[0.12em] text-app-muted">Verified</p>
                                    <p className="mt-1 font-medium text-app">{currentVerificationTimeLabel}</p>
                                  </div>
                                ) : null}
                              </div>
                              {currentContactKeyStatus === "changed" ? (
                                <div className="mt-2 border border-accent/50 bg-accent px-3 py-2 text-xs leading-5 text-app">
                                  Key changed. Compare again.
                                </div>
                              ) : null}
                              <div className="mt-2 flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleVerifyCurrentContactKey()}
                                  disabled={!currentSecurityCode}
                                  className="inline-flex items-center gap-2 rounded-full border border-app bg-[var(--app-panel)] px-3 py-1.5 text-xs font-medium text-app transition hover:bg-panel-soft disabled:opacity-60"
                                >
                                  <ShieldCheck className="h-4 w-4" />
                                  Verify
                                </button>
                                <span className="border border-app bg-[var(--app-panel)] px-2.5 py-1.5 text-[11px] text-app-muted">
                                  {currentVerificationMechanismLabel}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="mt-4 grid gap-2 sm:grid-cols-2">
                            <button
                              type="button"
                              onClick={() => handleReportUser(currentCounterpart)}
                              className="inline-flex items-center justify-center gap-2 rounded-full border border-app bg-panel-soft px-4 py-2 text-sm font-medium text-app transition hover:bg-[var(--app-panel)]"
                            >
                              <Flag className="h-4 w-4" />
                              Report
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleBlockUser(currentCounterpart)}
                              disabled={blockingUserId === currentCounterpart.id}
                              className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--app-accent)] px-4 py-2 text-sm font-medium text-primary-foreground transition hover:brightness-110 disabled:opacity-60"
                            >
                              {blockingUserId === currentCounterpart.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Ban className="h-4 w-4" />
                              )}
                              {isCurrentCounterpartBlocked ? "Blocked" : "Block"}
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {isCurrentChatLocked ? (
                        <div className="absolute inset-x-4 bottom-4 top-[5.2rem] z-20 flex items-center justify-center border border-app bg-[var(--app-panel)] p-4 shadow-[0_16px_42px_rgba(0,0,0,0.2)]">
                          <div className="max-w-xs text-center">
                            <Lock className="mx-auto h-8 w-8 text-[var(--app-cyan)]" />
                            <h3 className="mt-3 text-lg font-semibold text-app">Locked chat</h3>
                            <p className="mt-1 text-xs leading-5 text-app-muted">
                              Unlock to view and reply.
                            </p>
                            <button
                              type="button"
                              onClick={handleUnlockCurrentChat}
                              className="mt-4 rounded-full bg-[var(--app-cyan)] px-4 py-2 text-sm font-semibold text-primary-foreground shadow-[0_12px_28px_rgba(6,182,212,0.2)] transition hover:brightness-105"
                            >
                              Unlock
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {catchUpSummary.length > 0 ? (
            <div className="chip-cyan mx-5 mt-4 p-4">
                          <p className={"text-xs uppercase tracking-[0.22em] text-[var(--app-cyan)]"}>Catch Me Up</p>
                          <div className={"mt-3 space-y-2 text-sm text-app"}>
                            {catchUpSummary.map((item) => (
                              <p key={item}>â€¢ {item}</p>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {currentCounterpart && currentContactKeyStatus !== "verified" ? (
                        <div className="mx-3 mt-3 flex justify-center">
                          <div className="flex w-full max-w-[34rem] items-center gap-3 border border-accent/50 bg-[linear-gradient(135deg,rgba(245,158,11,0.13),color-mix(in_srgb,var(--app-panel)_94%,transparent))] px-3 py-2 text-app shadow-[0_12px_32px_rgba(0,0,0,0.16)]">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-accent/50 bg-accent text-accent-foreground">
                              <ShieldAlert className="h-4 w-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-app">
                                {currentContactKeyStatus === "changed" ? "Security key changed" : "Security code pending"}
                              </p>
                              <p className="truncate text-xs text-app-muted">
                                {currentContactKeyStatus === "changed" ? "Compare again before trusted chats." : "Match the 6 groups on both devices."}
                              </p>
                            </div>
                            <div className="h-8 w-px shrink-0 bg-accent" />
                            <button
                              type="button"
                              onClick={() => setIsContactSheetOpen(true)}
                              className="shrink-0 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-foreground transition hover:brightness-105"
                            >
                              Compare
                            </button>
                          </div>
                        </div>
                      ) : null}

                      <div
                        ref={messageListRef}
                        className="relative flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-3 scrollbar-thin"
                        style={currentChatBackgroundStyle}
                      >
                        {visibleMessages.length === 0 ? (
            <div className="story-card mx-auto max-w-sm border border-app bg-[var(--app-panel)] p-4 text-center shadow-[0_12px_30px_rgba(17,24,39,0.08)]">
                            <Rocket className="mx-auto h-7 w-7 text-[var(--app-cyan)]" />
                            <h3 className="mt-3 text-lg font-semibold text-app">
                              {chatMessageSearch ? "No matches" : "Start chat"}
                            </h3>
                            <p className="mt-1 text-xs leading-5 text-app-muted">
                              {chatMessageSearch
                                ? "Try another search."
                                : "Send the first message."}
                            </p>
                          </div>
                        ) : (
                          <VirtualizedMessageList
                            items={visibleMessages}
                            scrollContainerRef={messageListRef}
                            getKey={(message) => message.id}
                            renderItem={(message) => {
                              const resolvedMessage = resolveMessageMedia(message);
                              const replyCount = threadReplyMap.get(message.id)?.length ?? 0;
                              const isOwnMessage = resolvedMessage.senderId === user.id;
                              return (
                                <>
                                  <MessageBubble
                                    message={resolvedMessage}
                                    own={isOwnMessage}
                                    translatedContent={translatedMessages[resolvedMessage.id]}
                                    mediaRoom={mediaRoom}
                                    onEdit={isOwnMessage && resolvedMessage.messageType === "text" ? () => handleBeginEditMessage(resolvedMessage) : undefined}
                                    onForward={() => handleForwardMessage(resolvedMessage)}
                                    onOpenThread={() => handleOpenThread(resolvedMessage)}
                                    onReport={() => handleReportMessage(resolvedMessage)}
                                    onStar={() => void handleToggleStarMessage(resolvedMessage)}
                                    isStarred={starredMessageIds.has(resolvedMessage.id)}
                                    onReact={(emoji) => void handleQuickReaction(resolvedMessage.id, emoji)}
                                    onReply={() => handleReplyMessage(resolvedMessage)}
                                    onSyncMedia={(payload) => void handleSyncInlineMedia(payload)}
                                    onVote={(optionId) => void handlePollVote(resolvedMessage.id, optionId)}
                                  />
                                  {replyCount > 0 ? (
                                    <div className={cn("mt-1 flex", isOwnMessage ? "justify-end pr-12" : "justify-start pl-12")}>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenThread(resolvedMessage)}
                                        className="inline-flex items-center justify-center gap-2 rounded-full border border-primary/30 bg-primary/15 px-3 py-1 text-[11px] font-semibold uppercase leading-none tracking-[0.14em] text-primary"
                                      >
                                        {replyCount} repl{replyCount === 1 ? "y" : "ies"}
                                      </button>
                                    </div>
                                  ) : null}
                                </>
                              );
                            }}
                          />
                        )}
                      </div>

                      {activeThreadRoot ? (
                        <aside className="mx-3 mb-2 max-h-[38vh] overflow-hidden border border-app bg-[var(--app-panel)] p-3 shadow-[0_14px_34px_rgba(0,0,0,0.2)] md:absolute md:bottom-[5.75rem] md:right-4 md:z-20 md:mx-0 md:w-[min(24rem,calc(100%-2rem))]">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--app-cyan)]/80">Thread</p>
                              <p className="text-xs text-app-muted">
                                {activeThreadReplies.length} repl{activeThreadReplies.length === 1 ? "y" : "ies"}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveThreadMessageId(null)}
                              className="rounded-full border border-app bg-[var(--app-panel)] px-2.5 py-1 text-[11px] font-semibold text-app-muted transition hover:bg-panel-soft"
                            >
                              Close
                            </button>
                          </div>

                          <div className="mt-2 border border-app bg-panel-soft px-3 py-2">
                            <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.14em] text-app-muted">
                              <span>{getDisplayName(activeThreadRoot.sender, "Message")}</span>
                              {currentEditHistory.length > 0 ? (
                                <span className="inline-flex items-center gap-1">
                                  <Clock3 className="h-3 w-3" />
                                  {currentEditHistory.length} edit{currentEditHistory.length === 1 ? "" : "s"}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-1 line-clamp-2 text-xs leading-5 text-app">
                              {getCompactMessagePreview(resolveMessageMedia(activeThreadRoot))}
                            </p>
                          </div>

                          <div className="mt-2 max-h-[18rem] space-y-2 overflow-y-auto pr-1">
                            {activeThreadReplies.length === 0 ? (
                              <div className="border border-dashed border-app bg-[var(--app-panel)] px-3 py-2 text-center text-xs text-app-muted">
                                No replies
                              </div>
                            ) : (
                              activeThreadReplies.map((message) => (
                                (() => {
                                  const resolvedMessage = resolveMessageMedia(message);
                                  return (
                                <MessageBubble
                                  key={resolvedMessage.id}
                                  message={resolvedMessage}
                                  own={resolvedMessage.senderId === user.id}
                                  translatedContent={translatedMessages[resolvedMessage.id]}
                                  mediaRoom={mediaRoom}
                                  onEdit={resolvedMessage.senderId === user.id && resolvedMessage.messageType === "text" ? () => handleBeginEditMessage(resolvedMessage) : undefined}
                                  onForward={() => handleForwardMessage(resolvedMessage)}
                                  onOpenThread={() => handleOpenThread(resolvedMessage)}
                                  onReport={() => handleReportMessage(resolvedMessage)}
                                  onStar={() => void handleToggleStarMessage(resolvedMessage)}
                                  isStarred={starredMessageIds.has(resolvedMessage.id)}
                                  onReact={(emoji) => void handleQuickReaction(resolvedMessage.id, emoji)}
                                  onReply={() => handleReplyMessage(resolvedMessage)}
                                  onSyncMedia={(payload) => void handleSyncInlineMedia(payload)}
                                  onVote={(optionId) => void handlePollVote(resolvedMessage.id, optionId)}
                                />
                                  );
                                })()
                              ))
                            )}
                          </div>
                        </aside>
                      ) : null}

                      <form
                        onSubmit={handleSendMessage}
                        className={cn(
                          "safe-bottom sticky bottom-0 z-10 border-t border-app bg-panel-strong px-4 py-2.5",
                          isCurrentChatLocked && "pointer-events-none opacity-40"
                        )}
                        style={{ bottom: `${mobileComposerOffset}px` }}
                      >
                        {(editingMessage || replyingTo || forwardingMessage) && (
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border border-app bg-panel-soft px-3 py-2 text-xs text-app">
                            <div className="min-w-0">
                              <p className="font-semibold text-app">
                                {editingMessage
                                  ? `Editing${editingMessage.editCount > 0 ? ` Â· ${editingMessage.editCount}` : ""}`
                                  : replyingTo
                                    ? `Reply to ${getDisplayName(replyingTo.sender, "message")}`
                                    : "Forwarding"}
                              </p>
                              <p className="line-clamp-1 text-app-muted">
                                {editingMessage || replyingTo || forwardingMessage
                                  ? getCompactMessagePreview((editingMessage || replyingTo || forwardingMessage) as MessageRecord)
                                  : "Message"}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMessage(null);
                                setEditDraft("");
                                setReplyingTo(null);
                                setForwardingMessage(null);
                              }}
                              className="rounded-full border border-app bg-[var(--app-panel)] px-2.5 py-1 text-[11px] font-semibold text-app-muted transition hover:bg-panel-soft"
                            >
                              Clear
                            </button>
                          </div>
                        )}
                        {editingMessage && currentEditHistory.length > 0 ? (
                          <div className="mb-2 border border-app bg-panel-soft px-3 py-2 text-xs text-app">
                            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-app-muted">
                              <Clock3 className="h-3.5 w-3.5" />
                              {currentEditHistory.length} edit{currentEditHistory.length === 1 ? "" : "s"}
                            </div>
                            <div className="hidden">
                              {currentEditHistory.map((edit) => (
                                <div key={edit.id} className="rounded-xl border border-app bg-[var(--app-panel)] px-3 py-3">
                                  <p className="text-[11px] uppercase tracking-[0.18em] text-app-muted">
                                    {getDisplayName(edit.editor)} Â· {formatDistanceToNowStrict(edit.createdAt, { addSuffix: true })}
                                  </p>
                                  <p className="mt-2 text-xs text-app-muted line-through">{edit.previousContent}</p>
                                  <p className="mt-1 text-sm text-app">{edit.nextContent}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null}
                        {(messageSendState.status === "running" ||
                          messageSendState.status === "retrying" ||
                          messageSendState.status === "failed" ||
                          messageSendState.status === "blocked-offline") && (
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border border-app bg-panel-soft px-3 py-2 text-xs text-app">
                            <div className="min-w-0">
                              <p className="font-semibold">
                                {messageSendState.status === "blocked-offline"
                                  ? "Waiting for connection"
                                  : messageSendState.status === "retrying"
                                    ? `Retrying ${messageSendState.attempt}`
                                    : messageSendState.status === "running"
                                      ? "Sending..."
                                      : "Not sent"}
                              </p>
                              <p className="text-[11px] text-app-muted">
                                {messageSendState.error ||
                                  (messageSendState.status === "running"
                                    ? "Draft kept"
                                    : "Draft available")}
                              </p>
                            </div>
                            {lastFailedMessageSubmitter ? (
                              <button
                                type="button"
                                onClick={handleRetryLastMessage}
                                disabled={!isOnline || messageSendState.status === "running" || messageSendState.status === "retrying"}
                                className="rounded-full bg-[var(--app-cyan)] px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-50"
                              >
                                Retry
                              </button>
                            ) : null}
                          </div>
                        )}
                        {(attachmentUrl ||
                          voiceNoteUrl ||
                          isUploadingAttachment ||
                          isUploadingVoiceNote ||
                          attachmentUploadState.status === "failed" ||
                          voiceUploadState.status === "failed") && (
                          <div className="mb-2 flex items-center justify-between gap-2 border border-app bg-panel-soft px-3 py-2 text-xs text-app">
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium text-app">
                                {attachmentFileName ||
                                  (voiceNoteUrl
                                    ? "Voice note"
                                    : isUploadingAttachment || isUploadingVoiceNote
                                      ? "Preparing..."
                                      : "Attachment")}
                              </p>
                              <p className="text-[11px] text-app-muted">
                                {isUploadingAttachment || isUploadingVoiceNote
                                  ? (isUploadingVoiceNote ? voiceUploadState : attachmentUploadState).status === "retrying"
                                    ? `Retrying ${(isUploadingVoiceNote ? voiceUploadState : attachmentUploadState).attempt}`
                                    : `Uploading ${Math.max(0, Math.min(100, (isUploadingVoiceNote ? voiceUploadState : attachmentUploadState).progress))}%`
                                  : voiceNoteUrl
                                    ? `Ready${voiceNoteDuration ? ` â€¢ ${voiceNoteDuration}s` : ""}`
                                    : attachmentUrl
                                      ? `${messageType === "image" ? "Photo" : messageType === "video" ? "Video" : "File"} ready`
                                      : "Waiting"}
                              </p>
                              {voiceNoteUrl ? (
                                <div className="mt-3">
                                  <AudioWaveformPlayer audioUrl={voiceNoteUrl} waveform={voiceNoteWaveform} className="w-full" />
                                </div>
                              ) : null}
                              {isUploadingAttachment || isUploadingVoiceNote ? (
                                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--app-panel)]">
                                  <div
                                    className="h-full rounded-full bg-[var(--app-cyan)] transition-[transform,opacity]"
                                    style={{
                                      width: `${Math.max(
                                        6,
                                        Math.min(100, (isUploadingVoiceNote ? voiceUploadState : attachmentUploadState).progress)
                                      )}%`,
                                    }}
                                  />
                                </div>
                              ) : null}
                              {attachmentUploadState.status === "failed" || voiceUploadState.status === "failed" ? (
                                <p className="mt-1 text-xs text-[var(--app-accent)]">
                                  {(voiceUploadState.status === "failed" ? voiceUploadState.error : attachmentUploadState.error) ||
                                    "Upload failed. Retry when online."}
                                </p>
                              ) : null}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setAttachmentMediaAssetId(null);
                                setAttachmentStorageId(null);
                                setAttachmentMimeType(null);
                                setAttachmentUrl("");
                                setAttachmentFileName("");
                                setAttachmentFileSize(undefined);
                                setMessageType("text");
                                resetTransferState(setAttachmentUploadState);
                                resetVoiceNoteDraft();
                              }}
                              className="rounded-full border border-app bg-[var(--app-panel)] px-2.5 py-1 text-[11px] font-semibold text-app-muted transition hover:bg-panel-soft"
                            >
                              Clear
                            </button>
                          </div>
                        )}
                        <div className="hidden">
                          <button
                            type="button"
                            onClick={() => handleOpenYouTubePicker()}
                            className={cn(
                              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition",
                              user.youtubeConnected && youtubeLibrary.length > 0
                                ? "button-accent"
                                : "border border-app bg-panel-soft text-app-muted hover:bg-[var(--app-panel)]"
                            )}
                          >
                            <Video className="h-4 w-4" />
                            YouTube
                          </button>
                          <p className="self-center text-xs uppercase tracking-[0.18em] text-app-muted">
                            Pick a claimed video or playlist and launch it straight into the synced room
                          </p>
                        </div>
                        <div className="hidden">
                          <select
                            value={messageType}
                            onChange={(event) =>
                              handleMessageTypeChange(event.target.value as MessageRecord["messageType"])
                            }
                            className="input-shell rounded-xl border border-app bg-panel-soft px-4 py-3 text-sm text-app outline-none"
                          >
                            <option value="text">Text</option>
                            <option value="image">Image upload</option>
                            <option value="video">Video upload</option>
                            <option value="audio">Voice Note</option>
                            <option value="file">File upload</option>
                            <option value="location">Location</option>
                            <option value="youtube">YouTube</option>
                            <option value="poll">Poll</option>
                            <option value="contact">Contact</option>
                            <option value="sticker">Sticker</option>
                            <option value="gif">GIF</option>
                          </select>
                          {(messageType === "image" ||
                            messageType === "video" ||
                            messageType === "file") && (
                  <div className="flex items-center justify-between gap-2 border border-app bg-panel-soft px-3 py-2 text-xs text-app">
                              <div className="min-w-0">
                                <p className="truncate font-medium text-app">
                                  {attachmentFileName ||
                                    (isUploadingAttachment
                                      ? "Uploading..."
                                      : `No ${messageType}`)}
                                </p>
                                <p className="text-[11px] text-app-muted">
                                  {isUploadingAttachment
                                    ? "Uploading"
                                    : attachmentUrl
                                      ? "Ready"
                                      : `Upload ${messageType}`}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => attachmentInputRef.current?.click()}
                                disabled={isUploadingAttachment || !selectedChatId}
                                className="button-accent shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold"
                              >
                                {isUploadingAttachment ? "Uploading" : "Upload"}
                              </button>
                              <input
                                ref={attachmentInputRef}
                                type="file"
                                accept={
                                  messageType === "image"
                                    ? "image/*"
                                    : messageType === "video"
                                      ? "video/*"
                                      : "*/*"
                                }
                                className="hidden"
                                onChange={(event) => {
                                  const file = event.target.files?.[0];
                                  if (file) {
                                    void handleAttachmentUpload(file);
                                  }
                                  event.target.value = "";
                                }}
                              />
                            </div>
                          )}
                          {(messageType === "location" || messageType === "youtube") && (
                            <input
                              value={attachmentUrl}
                              onChange={(event) => setAttachmentUrl(event.target.value)}
                              placeholder={
                                messageType === "location"
                                  ? "Paste the location link or coordinates"
                                  : "Paste the YouTube link"
                              }
                              className="input-shell rounded-xl border border-app bg-panel-soft px-3 py-2 text-sm text-app outline-none placeholder:text-app-muted"
                            />
                          )}
                          {messageType === "audio" && (
                  <div className="flex flex-wrap items-center gap-2 border border-app bg-panel-soft px-3 py-2 text-xs text-app">
                              <button
                                type="button"
                                onClick={() =>
                                  isRecordingVoiceNote ? handleStopVoiceNote() : void handleStartVoiceNote()
                                }
                                disabled={isUploadingVoiceNote}
                                className={cn(
                                  "inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-medium transition",
                                  isRecordingVoiceNote
                                    ? "button-accent text-primary-foreground"
                                    : "border border-app bg-[var(--app-panel)] text-app",
                                  isUploadingVoiceNote && "cursor-not-allowed opacity-70"
                                )}
                              >
                                {isUploadingVoiceNote ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : isRecordingVoiceNote ? (
                                  <Square className="h-4 w-4" />
                                ) : (
                                  <Mic className="h-4 w-4" />
                                )}
                                {isUploadingVoiceNote
                                  ? "Uploading"
                                  : isRecordingVoiceNote
                                    ? "Stop"
                                    : "Record"}
                              </button>
                              <div className="text-[11px] text-app-muted">
                                {voiceNoteUrl
                                  ? `Ready${voiceNoteDuration ? ` â€¢ ${voiceNoteDuration}s` : ""}`
                                  : isRecordingVoiceNote
                                    ? "Recording"
                                    : "Tap to capture"}
                              </div>
                              {voiceNoteUrl && (
                                <button
                                  type="button"
                                  onClick={resetVoiceNoteDraft}
                                  className="rounded-full border border-app bg-[var(--app-panel)] px-2.5 py-1 text-[11px] font-semibold text-app-muted transition hover:bg-panel-soft"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                          )}
                          {messageType === "contact" && (
                            <select
                              value={sharedContactUserId}
                              onChange={(event) => setSharedContactUserId(event.target.value)}
                              className="input-shell rounded-xl border border-app bg-panel-soft px-3 py-2 text-sm text-app outline-none"
                            >
                              <option value="">Choose a friend to share</option>
                              {friends.map((friend) => (
                                <option key={friend.id} value={friend.id}>
                                  {getDisplayName(friend)}
                                </option>
                              ))}
                            </select>
                          )}
                          {messageType === "poll" && (
                            <textarea
                              value={pollDraft}
                              onChange={(event) => setPollDraft(event.target.value)}
                              rows={3}
                              placeholder="One poll option per line"
                              className="input-shell rounded-xl border border-app bg-panel-soft px-3 py-2 text-sm text-app outline-none placeholder:text-app-muted"
                            />
                          )}
                        </div>
                        <div className="hidden">
                          <div className="flex flex-wrap gap-2">
                            {[0, 3600, 86400].map((seconds) => (
                              <button
                                key={seconds}
                                type="button"
                                onClick={() => setDisappearingSeconds(seconds)}
                                className={cn(
                                  "rounded-full border px-3 py-1.5 text-xs transition",
                                  disappearingSeconds === seconds
                                    ? "border-[var(--app-cyan)]/20 bg-[var(--app-panel)] text-app"
                                    : "border-app bg-panel-soft text-app-muted"
                                )}
                              >
                                <TimerReset className="mr-2 inline h-3.5 w-3.5" />
                                {seconds === 0 ? "Keep" : seconds === 3600 ? "1 hour" : "24 hours"}
                              </button>
                            ))}
                          </div>
                  <div className="border border-app bg-panel-soft px-3 py-2 text-xs text-app-muted">
                            {disappearingSeconds === 0 ? "Messages stay" : `Auto clear in ${disappearingSeconds === 3600 ? "1 hour" : "24 hours"}`}
                          </div>
                        </div>
                        {smartReplies.length > 0 && messageType === "text" ? (
                          <div className="mb-2 flex flex-wrap gap-2">
                            {smartReplies.map((reply) => (
                              <button
                                key={reply}
                                type="button"
                                onClick={() => handleTyping(reply)}
                                className="rounded-full border border-app bg-[var(--app-panel)] px-3 py-1.5 text-xs text-app transition hover:bg-panel-soft"
                              >
                                {reply}
                              </button>
                            ))}
                            {isGeneratingSmartReplies ? (
                              <span className="chip-cyan rounded-full px-3 py-1.5 text-xs">
                                Thinking...
                              </span>
                            ) : null}
                          </div>
                        ) : null}
              <div className="border border-app bg-[linear-gradient(180deg,color-mix(in_srgb,var(--app-panel-strong)_94%,rgba(255,255,255,0.04)),color-mix(in_srgb,var(--app-panel)_96%,transparent))] p-2 shadow-[0_14px_34px_rgba(0,0,0,0.14)]">
                          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:gap-3">
                            <div className="order-1 flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                onClick={handleOpenYouTubePicker}
                                disabled={!user.youtubeConnected}
                                className={cn(
                                  "inline-flex h-11 w-11 items-center justify-center rounded-2xl border transition disabled:opacity-45",
                                  user.youtubeConnected
                                    ? "border-[var(--app-cyan)]/20 bg-[var(--app-cyan)]/10 text-[var(--app-cyan)] hover:-translate-y-0.5 hover:bg-[var(--app-cyan)]/15"
                                    : "border-app bg-panel-soft text-app-muted",
                                )}
                                aria-label="Open YouTube picker"
                                title="Open YouTube picker"
                              >
                                <Youtube className="h-5 w-5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  SoundManager.playModalOpen();
                                  setIsCameraEffectsOpen(true);
                                }}
                                disabled={!selectedChatId || isUploadingAttachment}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-app bg-[var(--app-panel)] text-app transition hover:-translate-y-0.5 hover:bg-panel-soft disabled:opacity-60"
                                aria-label="Open camera effects"
                                title="Open camera effects"
                              >
                                <Camera className="h-5 w-5" />
                              </button>
                              <button
                                type="button"
                                onClick={handleOpenAttachmentPicker}
                                disabled={isUploadingAttachment || !selectedChatId}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-app bg-[var(--app-panel)] text-app transition hover:-translate-y-0.5 hover:bg-panel-soft disabled:opacity-60"
                                aria-label="Attach file"
                              >
                                <Paperclip className="h-5 w-5" />
                              </button>
                            </div>

                            <div className="order-3 relative flex min-h-[56px] w-full min-w-0 flex-none items-center gap-1 rounded-[1.35rem] border border-app bg-[var(--app-panel)] px-2 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] sm:order-2 sm:min-h-[62px] sm:w-auto sm:flex-1 sm:px-3">
                              <button
                                type="button"
                                onClick={() => setShowComposerEmojiPicker((current) => !current)}
                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-app-muted transition hover:bg-panel-soft hover:text-app"
                                aria-label="Open emoji picker"
                              >
                                <Smile className="h-5 w-5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowStickerGifPicker((current) => !current);
                                  setShowComposerEmojiPicker(false);
                                }}
                                className={cn(
                                  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[11px] font-bold leading-none tracking-[0.04em] transition",
                                  showStickerGifPicker
                                    ? "bg-[var(--app-cyan)]/10 text-[var(--app-cyan)]"
                                    : "text-app-muted hover:bg-panel-soft hover:text-app"
                                )}
                                aria-label="Open sticker and GIF picker"
                              >
                                GIF
                              </button>

                              <textarea
                                ref={messageComposerRef}
                                value={editingMessage ? editDraft : messageText}
                                onChange={(event) => handleTyping(event.target.value)}
                                placeholder={
                                  editingMessage
                                    ? "Update your message"
                                    : messageType === "audio"
                                    ? "Add an optional caption for the voice note..."
                                    : messageType === "sticker"
                                      ? "Pick a sticker or paste one here"
                                      : messageType === "gif"
                                        ? "Pick a GIF or paste a GIF URL"
                                    : "Write a message"
                                }
                                rows={1}
                                className="max-h-36 min-h-[44px] min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-[15px] leading-6 text-app outline-none placeholder:text-app-muted"
                              />

                              <button
                                type="button"
                                onClick={() => {
                                  if (isRecordingVoiceNote) {
                                    handleStopVoiceNote();
                                    return;
                                  }
                                  if (messageType === "audio" && voiceNoteUrl) {
                                    resetVoiceNoteDraft();
                                    return;
                                  }
                                  void handleStartVoiceNote();
                                }}
                                className={cn(
                                  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition",
                                  isRecordingVoiceNote || messageType === "audio"
                                    ? "bg-primary/15 text-primary shadow-[0_10px_30px_rgba(16,185,129,0.12)]"
                                    : "border border-app bg-panel-soft text-app hover:bg-[var(--app-panel)]",
                                )}
                                aria-label={isRecordingVoiceNote ? "Stop voice note recording" : "Record voice note"}
                              >
                                {isUploadingVoiceNote ? (
                                  <Loader2 className="h-5 w-5 animate-spin" />
                                ) : isRecordingVoiceNote ? (
                                  <Square className="h-5 w-5" />
                                ) : (
                                  <Mic className="h-5 w-5" />
                                )}
                              </button>

                              {showComposerEmojiPicker ? (
                                <div className="absolute bottom-[calc(100%+0.75rem)] left-0 z-30 w-[min(22rem,calc(100vw-2rem))] rounded-[1.5rem] border border-app bg-[var(--app-panel)] p-3 shadow-[0_24px_60px_rgba(17,24,39,0.14)]">
                                  <div className="mb-2 flex items-center justify-between">
                                    <span className="text-[11px] uppercase tracking-[0.18em] text-app-muted">
                                      Emojis
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setShowComposerEmojiPicker(false)}
                                      className="rounded-full px-2 py-1 text-[11px] text-app-muted transition hover:bg-panel-soft hover:text-app"
                                    >
                                      Close
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-8 gap-1.5">
                                    {COMPOSER_EMOJIS.map((emoji) => (
                                      <button
                                        key={emoji}
                                        type="button"
                                        onClick={() => handleInsertComposerEmoji(emoji)}
                                        className="flex h-10 w-10 items-center justify-center rounded-2xl text-xl transition hover:-translate-y-0.5 hover:bg-panel-soft"
                                      >
                                        {emoji}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              ) : null}
                              {showStickerGifPicker ? (
                                <div className="absolute bottom-[calc(100%+0.75rem)] left-0 z-30 w-[min(24rem,calc(100vw-2rem))] rounded-[1.5rem] border border-app bg-[var(--app-panel)] p-3 shadow-[0_24px_60px_rgba(17,24,39,0.14)]">
                                  <div className="mb-3 flex items-center justify-between">
                                    <span className="text-[11px] uppercase tracking-[0.18em] text-app-muted">
                                      Stickers and GIFs
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setShowStickerGifPicker(false)}
                                      className="rounded-full px-2 py-1 text-[11px] text-app-muted transition hover:bg-panel-soft hover:text-app"
                                    >
                                      Close
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-8 gap-1.5">
                                    {STICKER_PACK.map((emoji) => (
                                      <button
                                        key={emoji}
                                        type="button"
                                        onClick={() => handlePickSticker(emoji)}
                                        className="flex h-10 w-10 items-center justify-center rounded-2xl text-xl transition hover:-translate-y-0.5 hover:bg-panel-soft"
                                      >
                                        {emoji}
                                      </button>
                                    ))}
                                  </div>
                                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                    {GIF_PACK.map((gif) => (
                                      <button
                                        key={gif.url}
                                        type="button"
                                        onClick={() => handlePickGif(gif.url)}
                                        className="overflow-hidden rounded-[1rem] border border-app bg-panel-soft text-left transition hover:bg-[var(--app-panel)]"
                                      >
                                        <img src={gif.url} alt={gif.label} className="h-20 w-full object-cover"  loading="lazy" decoding="async"/>
                                        <span className="block px-3 py-2 text-xs font-semibold text-app">{gif.label}</span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              ) : null}
                            </div>

                            <button
                            type="submit"
                            disabled={
                              isUploadingVoiceNote ||
                              isUploadingAttachment ||
                              messageSendState.status === "running" ||
                              messageSendState.status === "retrying" ||
                              (editingMessage ? !editDraft.trim() : false) ||
                              (messageType === "audio" && !voiceNoteUrl)
                            }
                            className="order-2 ml-auto inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-[1.1rem] bg-primary px-4 text-sm font-semibold leading-none text-primary-foreground transition-[transform,opacity] hover:-translate-y-0.5 hover:opacity-92 disabled:opacity-60 sm:order-3 sm:ml-0 sm:h-[62px] sm:min-w-[6.25rem] sm:rounded-[1.35rem] md:px-5"
                          >
                            {editingMessage ? <Edit3 className="h-5 w-5" /> : <Send className="h-5 w-5" />}
                            <span className="hidden sm:inline">{editingMessage ? "Save" : "Send"}</span>
                          </button>
                          </div>
                          <input
                            ref={attachmentInputRef}
                            type="file"
                            accept="image/*,video/*,audio/*,*/*"
                            className="hidden"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) {
                                void handleAttachmentUpload(file);
                              }
                              event.target.value = "";
                            }}
                          />
                        </div>
                      </form>
                    </>
                  ) : (
                    <div className="flex h-full min-h-0 items-start justify-center overflow-y-auto bg-app">
                      <ChatEmptyState
                        user={user}
                        hasChats={Boolean(chats?.some((chat) => !chat.preferences?.isArchived))}
                        friends={friends}
                        incomingRequests={incomingRequests}
                        onAddFriend={() => {
                          setActiveTab("friends");
                          setIsMobileAddFriendOpen(true);
                        }}
                        onOpenChat={(friend) => {
                          void handleCreateDirect(friend.id);
                        }}
                        onOpenMoments={() => setActiveTab("stories")}
                        onOpenGames={() => setActiveTab("features")}
                      />
                    </div>
                  )}
                </main>
              </section>
            )}

            {activeTab === "calls" && (
              <CallsTab
                callHistory={callHistoryItems}
                chats={allChats}
                onOpenChat={handleOpenChat}
                onStartCall={(chatId, mode) => void handleStartCall(mode, chatId)}
              />
            )}

            {activeTab === "friends" && (
              <FriendsTab
                user={user}
                friends={friends}
                filteredFriends={filteredFriends}
                selectedFriend={selectedFriend}
                friendSearch={friendSearch}
                userSearch={userSearch}
                groupName={groupName}
                groupTargets={groupTargets}
                availableUsers={availableUsers}
                incomingRequests={incomingRequests}
                outgoingRequests={outgoingRequests}
                isMobileAddFriendOpen={isMobileAddFriendOpen}
                onFriendSearchChange={setFriendSearch}
                onUserSearchChange={setUserSearch}
                onGroupNameChange={setGroupName}
                onGroupTargetsChange={setGroupTargets}
                onSelectedFriendChange={setSelectedFriendId}
                onMobileAddFriendOpenChange={setIsMobileAddFriendOpen}
                onCreateDirect={handleCreateDirect}
                onCreateGroup={handleCreateGroup}
                onSendFriendRequest={handleSendFriendRequest}
                onAcceptFriendRequest={handleAcceptFriendRequest}
                onRejectFriendRequest={handleRejectFriendRequest}
                onRemoveFriend={handleRemoveFriend}
                onBlockUser={handleBlockUser}
                onReportUser={handleReportUser}
                groupsPanel={
                  <CommunitiesTab
                    sessionToken={sessionToken}
                    friends={friends}
                    onOpenChat={handleOpenChat}
                  />
                }
              />
            )}

            {activeTab === "stories" && (
              <StoriesTab
                statusStories={statusStories}
                selectedStory={selectedStory}
                user={user}
                onOpenStoryStudio={() => setIsStoryStudioOpen(true)}
                onSelectStory={(storyId) => {
                  setSelectedStoryId(storyId);
                  void viewStory({ sessionToken, storyId: storyId as never });
                }}
                onCloseStory={() => setSelectedStoryId(null)}
                onReactToStory={(emoji) => {
                  if (!selectedStory) return;
                  void reactToStory({ sessionToken, storyId: selectedStory.id as never, emoji });
                }}
                onRemoveStory={(storyId) =>
                  void removeStory({ sessionToken, storyId: storyId as never })
                }
              />
            )}

            {activeTab === "features" && (
              <FeaturesTab
                chats={allChats}
                user={user}
                theme={theme}
                selectedGameId={selectedGameId}
                minimizedGameIds={minimizedGameIds}
                requestedPlayMode={requestedGamePlayMode}
                showLegacyPanel={ENABLE_LEGACY_FEATURES_PANEL}
                onTabChange={setActiveTab}
                onSelectedGameChange={setSelectedGameId}
                onMinimizedGameIdsChange={setMinimizedGameIds}
                onOpenChatLobby={(chatId) => {
                  setSelectedChatId(chatId);
                  setIsMobileThreadOpen(true);
                }}
                onChallengeLobby={async (chatId, gameId, _title, gameTitle) => {
                  if (!sessionToken) {
                    toast.error("Sign in again to start a game.");
                    return false;
                  }

                  try {
                    await startGame({
                      sessionToken,
                      chatId: chatId as never,
                      gameType: gameId as never,
                    });
                    return true;
                  } catch (error) {
                    toast.error(
                      error instanceof Error ? error.message : `Could not start ${gameTitle}`
                    );
                    return false;
                  }
                }}
                onLobbyOpened={(title, gameTitle) => {
                  SoundManager.playGameStart();
                  toast.success(`${gameTitle} lobby opened in ${title}.`);
                }}
                onOpenLegacyLobby={(chatId) => {
                  setSelectedChatId(chatId);
                  setActiveTab("chats");
                  setIsMobileThreadOpen(true);
                }}
              />
            )}

            {activeTab === "settings" && (
              <SettingsTab
                settingsView={settingsView}
                settingsTitle={settingsTitle}
                settingsMenuItems={settingsMenuItems}
                user={user}
                sessionToken={sessionToken}
                theme={theme}
                profileDraft={profileDraft}
                currentSettings={currentSettings}
                mediaUsage={currentMediaUsage}
                pendingMediaUploads={pendingMediaUploads.length}
                soundPreferences={soundPreferences}
                filteredChats={filteredChats}
                statusStories={statusStories}
                friends={friends}
                blockedUsers={blockedContacts}
                youtubeLibrary={youtubeLibrary}
                starredMessages={starredMessages}
                encryptionReady={encryptionReady}
                isUploadingAvatar={isUploadingAvatar}
                avatarFileName={avatarFileName}
                isEnhancingBio={isEnhancingBio}
                chatCacheEnabled={chatCacheEnabled}
                isBackingUpChats={isBackingUpChats}
                backupPassphrase={backupPassphrase}
                lastChatBackupAt={lastChatBackupAt}
                currentDeviceId={currentDeviceId}
                currentDeviceName={currentDeviceName}
                currentPublicKeyFingerprint={currentFingerprint}
                deviceKeys={deviceKeys}
                keyChangeEvents={keyChangeEvents}
                moderationAccess={currentModerationAccess}
                avatarInputRef={avatarInputRef}
                notificationToneInputRef={notificationToneInputRef}
                ringtoneInputRef={ringtoneInputRef}
                settingsInsetCardClass={settingsInsetCardClass}
                settingsSoftButtonClass={settingsSoftButtonClass}
                settingsSoftChipClass={settingsSoftChipClass}
                setSettingsView={setSettingsView}
                setProfileDraft={setProfileDraft}
                setBackupPassphrase={setBackupPassphrase}
                toggleTheme={toggleTheme}
                signOut={signOut}
                deleteAccount={deleteAccount}
                handleAvatarUpload={handleAvatarUpload}
                handleEnhanceBio={handleEnhanceBio}
                handleProfileSave={handleProfileSave}
                handleSettingsToggle={handleSettingsToggle}
                handleCustomToneUpload={handleCustomToneUpload}
                updateSoundPreferences={updateSoundPreferences}
                handleChatBackupToggle={handleChatBackupToggle}
                handleBackupChatsToDrive={handleBackupChatsToDrive}
                handleVerifyCurrentDevice={handleVerifyCurrentDevice}
                handleRevokeDeviceKey={handleRevokeDeviceKey}
                handleRemoveFriend={handleRemoveFriend}
                handleUnblockUser={handleUnblockUser}
                handleReportUser={handleReportUser}
                handleOpenChat={handleOpenChat}
              />
            )}
              </Suspense>

              </motion.div>
          </main>
        </div>
      </div>
      <MobileTabBar
        activeTab={activeTab}
        hidden={
          (isMobileThreadOpen && activeTab === "chats") ||
          Boolean(selectedStory) ||
          (Boolean(selectedFriend) && activeTab === "friends")
        }
        missedCallCount={missedCallCount}
        onTabChange={handlePrimaryTabChange}
      />
      {reportTarget ? (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-background/85 px-4 py-6">
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-sm border border-app bg-[var(--app-panel-strong)] p-4 text-app shadow-[0_16px_44px_rgba(0,0,0,0.24)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-app bg-panel-soft text-[var(--app-accent)]">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.16em] text-app-muted">
                    {reportTarget.contextLabel}
                  </p>
                  <h3 className="mt-0.5 text-base font-semibold text-app">{reportTarget.displayName}</h3>
                  <p className="mt-0.5 text-xs text-app-muted">Moderation review only.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-full p-2 text-app-muted transition hover:bg-panel-soft hover:text-app"
                aria-label="Close report dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="mt-4 block text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--app-accent)]">
              Reason
            </label>
            <select
              value={reportCategory}
              onChange={(event) => setReportCategory(event.target.value as ReportCategory)}
              className="mt-1.5 w-full rounded-xl border border-app bg-panel-soft px-3 py-2 text-sm text-app outline-none focus:border-[var(--app-cyan)]"
            >
              {REPORT_CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <label className="mt-3 block text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--app-accent)]">
              Details
            </label>
            <textarea
              value={reportDetails}
              onChange={(event) => setReportDetails(event.target.value)}
              rows={3}
              maxLength={1200}
              placeholder="Add context"
              className="mt-1.5 w-full resize-none rounded-xl border border-app bg-panel-soft px-3 py-2 text-sm leading-5 text-app outline-none placeholder:text-app-muted focus:border-[var(--app-cyan)]"
            />
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-full border border-app bg-panel-soft px-4 py-2 text-sm font-medium text-app transition hover:bg-[var(--app-panel)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingReport}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--app-accent)] px-4 py-2 text-sm font-medium text-primary-foreground transition hover:brightness-110 disabled:opacity-60"
              >
                {isSubmittingReport ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4" />}
                Submit
              </button>
            </div>
          </form>
        </div>
      ) : null}
      <Suspense fallback={null}>
        <ScreenEffectOverlay effect={activeScreenEffect} />
      </Suspense>
      <Suspense fallback={null}>
        <CallOverlay
          call={currentLiveCall}
          chatId={currentLiveCall?.chatId ?? selectedChatId}
          sessionToken={sessionToken}
          currentUser={user}
          ringtoneTone={currentRingtoneTone}
        />
      </Suspense>
      {currentChat && isChatSettingsOpen ? (
        <Suspense fallback={null}>
          <ChatSettingsSheet
            chat={currentChat}
            title={currentChatTitle}
            preferences={currentChatPreferences}
            isOpen={isChatSettingsOpen}
            onClose={() => {
              setIsChatSettingsOpen(false);
              SoundManager.playModalClose();
            }}
            onThemeChange={handleChatThemeChange}
            onBackgroundUpload={handleChatBackgroundUpload}
            onClearBackground={handleClearChatBackground}
            onNotificationToneChange={handleCurrentChatNotificationToneChange}
            onRingtoneChange={handleCurrentChatRingtoneChange}
            onPreviewNotificationTone={(tone) => SoundManager.previewNotificationTone(tone)}
            onPreviewRingtoneTone={(tone) => SoundManager.previewRingtoneTone(tone)}
            onArchiveToggle={handleArchiveCurrentChat}
            onLockToggle={handleLockCurrentChat}
            onPinToggle={handlePinCurrentChat}
            backgroundInputRef={chatBackgroundInputRef}
          />
        </Suspense>
      ) : null}
      {isStoryStudioOpen ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-background/90 sm:p-6">
          <div
            className={cn(
              "relative overflow-hidden fade-slide-enter",
              storyMediaUrl
                ? "h-full w-full shadow-2xl sm:max-h-[94vh] sm:max-w-[420px]"
                : "w-full max-w-sm border border-border bg-surface shadow-[var(--app-shadow)]"
            )}
          >
            <Suspense
              fallback={
                <div className="flex h-64 items-center justify-center bg-surface text-muted">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              }
            >
              <StatusComposer
              mediaUrl={storyMediaUrl}
              mediaType={storyMediaType}
              mediaFileName={storyMediaFileName}
              caption={caption}
              onCaptionChange={setCaption}
              onMediaUrlChange={setStoryMediaUrl}
              onSelectMediaFile={(file) => void handleStoryMediaUpload(file)}
              onMediaTypeChange={setStoryMediaType}
              audienceMode={storyAudienceMode}
              audienceUserIds={storyAudienceUserIds}
              audienceCandidates={friends}
              onAudienceModeChange={(mode) => {
                setStoryAudienceMode(mode);
                if (mode === "contacts") {
                  setStoryAudienceUserIds([]);
                }
              }}
              onAudienceUserIdsChange={setStoryAudienceUserIds}
              onPublish={(layout) => void handlePublishStoryLayout(layout)}
              onDiscard={handleDiscardStoryDraft}
              isPublishing={isPublishingStory}
              isUploadingMedia={isUploadingStoryMedia}
              uploadProgress={storyUploadState.progress}
              uploadStatus={storyUploadState.status}
              uploadError={storyUploadState.status === "failed" ? storyUploadState.error : undefined}
              />
            </Suspense>
          </div>
        </div>
      ) : null}
      {isYouTubePickerOpen && (
        <div className={"fixed inset-0 z-40 flex items-center justify-center bg-[var(--app-panel)] px-4"}>
    <div className={"glass-panel max-h-[85vh] w-full max-w-5xl overflow-hidden border border-app bg-[var(--app-panel)]"}>
            <div className={"flex items-center justify-between gap-4 border-b border-app px-5 py-4"}>
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-app-muted">YouTube library</p>
                <h3 className={"mt-2 text-2xl font-semibold text-app"}>Present Media to Session</h3>
              </div>
                            <button
                              type="button"
                              onClick={() => {
                                SoundManager.playModalClose();
                                setIsYouTubePickerOpen(false);
                              }}
                              className={"inline-flex h-10 w-10 items-center justify-center rounded-full border border-app bg-panel-soft text-app transition hover:bg-[var(--app-panel)]"}
                            >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[calc(85vh-88px)] overflow-y-auto p-5">
              {youtubeLibrary.length === 0 ? (
          <div className={"border border-app bg-panel-soft px-5 py-8 text-center"}>
                  <p className={"text-lg font-semibold text-app"}>No Media Resources Available</p>
                  <p className="mt-2 text-sm text-app-muted">
                    Your connected library has not loaded any saved items yet. Reconnect YouTube from Settings if needed, or paste a YouTube link directly in the media room.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {youtubeLibrary.map((item) => (
                    <button
                      key={`${item.kind}-${item.id}`}
                      type="button"
                      onClick={() => void handleShareYouTubeItem(item)}
                    className={"overflow-hidden border border-app bg-panel-soft text-left transition hover:bg-[var(--app-panel)]"}
                    >
                      {item.thumbnailUrl ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          className="h-56 w-full object-cover"
                         loading="lazy" decoding="async"/>
                      ) : (
                          <div className={"flex h-56 items-center justify-center bg-panel-soft text-app-muted"}>                          <Video className="h-8 w-8" />
                        </div>
                      )}
                      <div className="p-4">
                        <div className="flex items-center justify-between gap-3">
                          <p className={"font-semibold text-app"}>{item.title}</p>
                          <span className={"rounded-full border border-app bg-[var(--app-panel)] px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-app-muted"}>
                            {item.kind}
                          </span>
                        </div>
                        <p className="mt-2 line-clamp-3 text-sm leading-6 text-app-muted">
                          {item.description?.trim() || "Launch this item into the synced YouTube room."}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {isCameraEffectsOpen ? (
        <Suspense fallback={null}>
        <CameraWithEffects
          onCapture={handleCaptureCameraMessage}
          onClose={() => setIsCameraEffectsOpen(false)}
        />
        </Suspense>
      ) : null}
    </div>
  );
}
