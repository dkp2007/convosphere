import type { ChatThemeId } from "./chatThemes";

export type AppTheme = "light" | "dark";
export type ThemePreference = AppTheme | "system";
export type TabType = "chats" | "calls" | "friends" | "stories" | "communities" | "features" | "settings";
export type MessageType =
  | "text"
  | "image"
  | "video"
  | "audio"
  | "file"
  | "location"
  | "youtube"
  | "poll"
  | "contact"
  | "sticker"
  | "gif"
  | "game";

export type TicTacToeCell = "X" | "O" | null;
export type LudoColor = "red" | "blue" | "green" | "yellow";
export type Connect4Cell = "red" | "yellow" | null;
export type ConvoCadeGameId =
  | "tictactoe"
  | "connect4"
  | "wordclash"
  | "chess"
  | "ludo"
  | "snakes"
  | "drawguess"
  | "uno"
  | "colourclash"
  | "truthordare"
  | "dotsboxes"
  | "memorymatch";

export interface TicTacToeGamePayload {
  type: "tictactoe";
  players: {
    x: string;
    o: string;
  };
  board: TicTacToeCell[];
  turn: string;
  winner: string | "draw" | null;
}

export interface LudoGamePayload {
  type: "ludo";
  players: Array<{
    id: string;
    color: LudoColor;
  }>;
  tokens: Array<{
    id: string;
    owner: string;
    position: number;
  }>;
  turn: string;
  lastDiceRoll: number;
  actionRequired: "roll" | "move";
}

export interface SnakesGamePayload {
  type: "snakes";
  players: string[];
  positions: Record<string, number>;
  turn: string;
  snakes: Record<string, number>;
  ladders: Record<string, number>;
}

export interface DrawGuessStroke {
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
}

export interface DrawGuessGamePayload {
  type: "drawguess";
  drawerId: string;
  secretWord: string;
  strokes: DrawGuessStroke[];
  status: "playing" | "won" | "timeout";
  endTime: number;
}

export interface WordClashGamePayload {
  type: "wordclash";
  secretWord: string;
  attempts: Record<string, string[]>;
  winner: string | null;
}

export interface Connect4GamePayload {
  type: "connect4";
  players: {
    red: string;
    yellow: string;
  };
  grid: Connect4Cell[][];
  turn: string;
  winner: string | null;
}

export interface ConvoCadeLobbyPayload {
  type: "convocade";
  gameId: ConvoCadeGameId;
  gameTitle: string;
  hostId: string;
  mode: "online";
  status: "open" | "started" | "closed";
  createdAt: number;
  maxPlayers: number;
}

export type GamePayload =
  | TicTacToeGamePayload
  | LudoGamePayload
  | SnakesGamePayload
  | DrawGuessGamePayload
  | WordClashGamePayload
  | Connect4GamePayload
  | ConvoCadeLobbyPayload;

export type ScreenEffectType = "birthday" | "congrats" | "lfg";

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  displayName: string;
  googleConnected: boolean;
  youtubeConnected: boolean;
  youtubeConnectedAt: number | null;
  bio: string;
  avatarUrl: string;
  virtualNumber: string;
  statusMessage: string;
  accentColor: string;
  theme: AppTheme;
  language: string;
  role?: "user" | "moderator" | "admin";
  moderationStatus?: "clear" | "limited" | "suspended";
  restrictedUntil?: number | null;
  moderationNote?: string;
  publicKey: string;
  publicKeyFingerprint: string;
  publicKeyDeviceId: string;
  publicKeyUpdatedAt: number | null;
  lastSeenAt: number;
  isOnline: boolean;
  createdAt: number;
  updatedAt: number;
}

export type CallParticipantStatus =
  | "ringing"
  | "joining"
  | "connected"
  | "reconnecting"
  | "left"
  | "declined"
  | "missed";

export type CallQuality = "unknown" | "good" | "fair" | "poor" | "reconnecting";

export interface CallParticipantProfile extends UserProfile {
  callParticipantStatus?: CallParticipantStatus;
  callQuality?: CallQuality;
  callJoinedAt?: number | null;
  callLastSeenAt?: number | null;
  callRttMs?: number | null;
  callPacketLoss?: number | null;
  callAudioEnabled?: boolean | null;
  callVideoEnabled?: boolean | null;
}

export type ReportCategory =
  | "spam"
  | "harassment"
  | "hate"
  | "sexual"
  | "violence"
  | "self_harm"
  | "illegal"
  | "privacy"
  | "impersonation"
  | "other";

export interface BlockedUserRecord {
  id: string;
  blockedUserId: string;
  reason: string;
  createdAt: number;
  user: UserProfile | null;
}

export interface UserReportRecord {
  id: string;
  reportedUserId: string | null;
  chatId: string | null;
  messageId: string | null;
  storyId: string | null;
  category: ReportCategory;
  details: string;
  status: "open" | "reviewing" | "actioned" | "dismissed";
  priorityScore: number;
  spamScore: number;
  blockEvasionScore: number;
  evidenceSummary: string;
  createdAt: number;
  updatedAt: number;
  reportedUser: UserProfile | null;
}

export interface ModerationSignalRecord {
  id: string;
  subjectUserId: string;
  reporterId: string | null;
  reportId: string | null;
  chatId: string | null;
  messageId: string | null;
  signalType:
    | "spam_score"
    | "block_evasion"
    | "repeat_report"
    | "high_risk_category"
    | "appeal"
    | "manual_review";
  severity: "low" | "medium" | "high" | "critical";
  score: number;
  reasons: string[];
  status: "open" | "reviewed" | "dismissed";
  createdAt: number;
  updatedAt: number;
}

export interface ModerationAppealRecord {
  id: string;
  userId: string;
  reportId: string | null;
  targetType: "report_action" | "account_restriction" | "content_removal" | "other";
  reason: string;
  status: "open" | "reviewing" | "approved" | "rejected";
  reviewerId: string | null;
  reviewerNote: string;
  resolvedAt: number | null;
  createdAt: number;
  updatedAt: number;
  user: UserProfile | null;
}

export interface AbuseAuditLogRecord {
  id: string;
  actorUserId: string | null;
  targetUserId: string | null;
  reportId: string | null;
  appealId: string | null;
  messageId: string | null;
  action: string;
  metadata: string;
  createdAt: number;
}

export interface DeviceKeyRecord {
  id: string;
  deviceId: string;
  deviceName: string;
  publicKeyFingerprint: string;
  trustedAt: number | null;
  verifiedAt: number | null;
  revokedAt: number | null;
  lastSeenAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface KeyChangeEventRecord {
  id: string;
  deviceId: string;
  deviceName: string;
  previousPublicKeyFingerprint: string;
  nextPublicKeyFingerprint: string;
  createdAt: number;
}

export interface ContactKeyVerificationRecord {
  id: string;
  targetUserId: string;
  targetPublicKeyFingerprint: string;
  securityCode: string;
  verificationMechanism: string;
  securityCodeVersion: string;
  verifiedDeviceId: string | null;
  verifiedAt: number;
  updatedAt: number;
  target: UserProfile | null;
}

export interface ChatParticipant {
  id: string;
  userId: string;
  role: "admin" | "member";
  joinedAt: number;
  lastReadAt: number;
  typingUntil?: number;
  user: UserProfile;
}

export interface ChatSummary {
  id: string;
  name: string;
  description: string;
  avatarUrl: string;
  isGroup: boolean;
  createdBy: string;
  lastMessagePreview: string;
  lastMessageAt: number;
  createdAt: number;
  updatedAt: number;
  unreadCount: number;
  participants: ChatParticipant[];
  preferences: ChatPreferences;
}

export interface ChatPreferences {
  themeId: ChatThemeId;
  backgroundImageStorageId: string | null;
  backgroundImageUrl: string;
  notificationTone: string | null;
  ringtoneTone: string | null;
  isArchived: boolean;
  isLocked: boolean;
  isPinned: boolean;
}

export interface MessageRecord {
  id: string;
  chatId: string;
  senderId: string;
  clientSendId: string | null;
  mediaAssetId: string | null;
  content: string;
  messageType: MessageType;
  gamePayload: GamePayload | null;
  attachmentUrl: string;
  thumbnailUrl: string | null;
  mediaScanStatus: "pending" | "clean" | "blocked" | "failed" | null;
  mediaTranscodeStatus:
    | "not_required"
    | "pending"
    | "processing"
    | "ready"
    | "not_configured"
    | "failed"
    | null;
  mediaThumbnailStatus: "not_required" | "pending" | "ready" | "failed" | null;
  mediaProcessingStatus:
    | "uploading"
    | "uploaded"
    | "scanning"
    | "ready"
    | "blocked"
    | "failed"
    | "deleted"
    | null;
  mediaProcessingDetails: string | null;
  attachmentMimeType: string | null;
  attachmentDeletedAt: number | null;
  fileName: string;
  fileSize: number;
  audioTranscription: string | null;
  audioWaveform: number[] | null;
  screenEffect: ScreenEffectType | null;
  replyToMessageId: string | null;
  editedAt: number | null;
  editCount: number;
  forwardedFromMessageId: string | null;
  expiresAt: number | null;
  sharedContact: UserProfile | null;
  pollOptions: Array<{
    id: string;
    label: string;
    voteCount: number;
    selectedByMe: boolean;
  }>;
  reactions: Array<{
    emoji: string;
    count: number;
    reactedByMe: boolean;
  }>;
  replyPreview: {
    id: string;
    senderName: string;
    content: string;
    messageType: MessageType;
  } | null;
  status: "queued" | "sending" | "sent" | "delivered" | "read" | "failed" | "conflict";
  createdAt: number;
  sender: UserProfile | null;
}

export interface MediaUsageRecord {
  bytesUsed: number;
  bytesReserved: number;
  bytesQuota: number;
  bytesAvailable: number;
  assetCount: number;
  updatedAt: number;
}

export interface MessageEditRecord {
  id: string;
  messageId: string;
  editorId: string;
  previousContent: string;
  nextContent: string;
  createdAt: number;
  editor: UserProfile | null;
}

export type StoryFilterName =
  | "none"
  | "soft-glow"
  | "mono-noir"
  | "sunset-pop"
  | "frosted"
  | "vintage"
  | "glitch"
  | "chromatic"
  | "cyberpunk";

export type StoryFontStyle = "classic" | "modern" | "neon" | "typewriter";

export interface StoryTextOverlay {
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  rotation: number;
  color: string;
  background: string;
  fontStyle: StoryFontStyle;
}

export interface StoryStickerOverlay {
  id: string;
  emoji: string;
  x: number;
  y: number;
  size: number;
  rotation: number;
}

export interface StoryStrokePoint {
  x: number;
  y: number;
}

export interface StoryStroke {
  id: string;
  color: string;
  width: number;
  points: StoryStrokePoint[];
}

export interface StoryEraserStroke {
  id: string;
  width: number;
  points: StoryStrokePoint[];
}

export interface StoryMusicTrack {
  id: string;
  title: string;
  artist: string;
  thumbnailUrl: string;
  youtubeUrl: string;
  startSeconds: number;
  endSeconds: number;
}

export interface StoryLayout {
  filter: StoryFilterName;
  texts: StoryTextOverlay[];
  stickers: StoryStickerOverlay[];
  strokes: StoryStroke[];
  eraserStrokes: StoryEraserStroke[];
  videoMuted: boolean;
  music: StoryMusicTrack | null;
}

export interface MediaRoomRecord {
  id: string;
  chatId: string;
  currentMediaUrl: string;
  mediaType: "youtube" | "spotify" | "screenShare" | "canvas";
  playbackState: "playing" | "paused";
  timestamp: number;
  updatedAt: number;
  updatedBy: UserProfile | null;
}

export interface CanvasStrokeSegment {
  id: string;
  strokeId: string;
  chatId: string;
  userId: string;
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
  segmentIndex: number;
  completed: boolean;
  createdAt: number;
}

export interface CallSessionRecord {
  id: string;
  chatId: string;
  startedBy: string;
  mode: "voice" | "video";
  status: "ringing" | "active" | "ended";
  connectionMode: "mesh" | "sfu";
  sfuRoomId: string | null;
  sfuJoinUrl: string | null;
  sfuProvider: string | null;
  maxParticipants: number;
  acceptedAt: number | null;
  endedReason: "completed" | "declined" | "missed" | null;
  lastQuality: CallQuality;
  lastQualityAt: number | null;
  startedAt: number;
  endedAt: number | null;
  participants: CallParticipantProfile[];
  isIncoming?: boolean;
}

export interface CallHistoryRecord {
  id: string;
  chatId: string;
  startedBy: string;
  mode: "voice" | "video";
  status: "ringing" | "active" | "ended";
  endedReason: "completed" | "declined" | "missed" | null;
  startedAt: number;
  endedAt: number | null;
  durationSeconds: number | null;
  direction: "incoming" | "outgoing";
  isMissed: boolean;
  isGroup: boolean;
  connectionMode: "mesh" | "sfu";
  participantCount: number;
  lastQuality: CallQuality;
  title: string;
  subtitle: string;
  avatarUrl: string;
  counterpart: UserProfile | null;
  participants: UserProfile[];
}

export interface CallSignalRecord {
  id: string;
  callSessionId: string;
  chatId: string;
  senderId: string;
  targetUserId: string;
  signalType: "offer" | "answer" | "iceCandidate" | "renegotiate" | "screenShare" | "reaction";
  payload: string;
  createdAt: number;
}

export interface StoryRecord {
  id: string;
  mediaUrl: string;
  mediaType: "image" | "video";
  caption: string;
  layout: StoryLayout | null;
  audienceMode: "contacts" | "selected" | "excluded";
  audienceCount: number;
  createdAt: number;
  expiresAt: number;
  hasViewed: boolean;
  reactions: Record<string, number>;
  author: UserProfile | null;
}

export interface UserSettings {
  notificationsEnabled: boolean;
  soundsEnabled: boolean;
  vibrationEnabled: boolean;
  quietHoursEnabled: boolean;
  readReceiptsEnabled: boolean;
  lastSeenEnabled: boolean;
  autoTranslateEnabled: boolean;
  encryptionEnabled: boolean;
}
