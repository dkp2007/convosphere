import { createClient } from "https://esm.sh/@supabase/supabase-js@2.106.2";

type Json = Record<string, unknown>;

const defaultAllowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "https://convosphere2026.netlify.app",
];

function getAllowedOrigins() {
  return (Deno.env.get("CONVOSPHERE_ALLOWED_ORIGINS") ?? Deno.env.get("CORS_ORIGIN") ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
    .concat(defaultAllowedOrigins);
}

function getCorsHeaders(req: Request) {
  const requestOrigin = req.headers.get("origin") ?? "";
  const allowedOrigins = getAllowedOrigins();
  const allowOrigin = allowedOrigins.includes(requestOrigin) ? requestOrigin : allowedOrigins[0];
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Vary": "Origin",
    "Access-Control-Allow-Credentials": "true",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false },
});

const MEDIA_BUCKET = Deno.env.get("CONVOSPHERE_MEDIA_BUCKET") ?? "convosphere-media";
const THUMBNAIL_BUCKET = Deno.env.get("CONVOSPHERE_THUMBNAIL_BUCKET") ?? "convosphere-thumbnails";
const MEDIA_UPLOAD_TTL_MS = Number(Deno.env.get("CONVOSPHERE_MEDIA_UPLOAD_TTL_MS") ?? 1000 * 60 * 20);
const MEDIA_SIGNED_READ_TTL_SECONDS = Number(Deno.env.get("CONVOSPHERE_MEDIA_READ_TTL_SECONDS") ?? 60 * 60 * 24 * 7);
const MEDIA_QUOTA_BYTES = Number(Deno.env.get("CONVOSPHERE_MEDIA_QUOTA_BYTES") ?? 1024 * 1024 * 1024);
const MAX_MEDIA_UPLOAD_BYTES = Number(Deno.env.get("CONVOSPHERE_MAX_MEDIA_UPLOAD_BYTES") ?? 100 * 1024 * 1024);

function nowMs() {
  return Date.now();
}

function uuid() {
  return crypto.randomUUID();
}

type StoreConfig = {
  table: string;
  columns: Record<string, string>;
  jsonColumn?: string;
  orderColumn?: string;
};

const storeConfigs: Record<string, StoreConfig> = {
  users: {
    table: "convosphere_users",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      email: "email",
      username: "username",
      displayName: "display_name",
      externalAuthProvider: "external_auth_provider",
      externalAuthSubject: "external_auth_subject",
      googleConnected: "google_connected",
      youtubeAccessToken: "youtube_access_token",
      youtubeRefreshToken: "youtube_refresh_token",
      youtubeConnectedAt: "youtube_connected_at",
      bio: "bio",
      avatarUrl: "avatar_url",
      avatarStorageId: "avatar_storage_id",
      virtualNumber: "virtual_number",
      phone: "phone",
      phoneVerified: "phone_verified",
      phoneVerifiedAt: "phone_verified_at",
      termsAcceptedAt: "terms_accepted_at",
      privacyAcceptedAt: "privacy_accepted_at",
      enrollmentCompletedAt: "enrollment_completed_at",
      statusMessage: "status_message",
      accentColor: "accent_color",
      theme: "theme",
      language: "language",
      role: "role",
      moderationStatus: "moderation_status",
      restrictedUntil: "restricted_until",
      moderationNote: "moderation_note",
      publicKey: "public_key",
      publicKeyFingerprint: "public_key_fingerprint",
      publicKeyDeviceId: "public_key_device_id",
      publicKeyUpdatedAt: "public_key_updated_at",
      lastSeenAt: "last_seen_at",
      isOnline: "is_online",
      deletedAt: "deleted_at",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  chats: {
    table: "convosphere_chats",
    orderColumn: "updated_at_ms",
    columns: {
      id: "id",
      type: "type",
      directKey: "direct_key",
      name: "name",
      description: "description",
      avatarUrl: "avatar_url",
      createdBy: "created_by",
      lastMessageId: "last_message_id",
      lastMessagePreview: "last_message_preview",
      lastMessageAt: "last_message_at",
      themeId: "theme_id",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  chatMembers: {
    table: "convosphere_chat_members",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      chatId: "chat_id",
      userId: "user_id",
      role: "role",
      joinedAt: "joined_at",
      lastReadAt: "last_read_at",
      typingUntil: "typing_until",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  messages: {
    table: "convosphere_messages",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      chatId: "chat_id",
      senderId: "sender_id",
      clientSendId: "client_send_id",
      mediaAssetId: "media_asset_id",
      content: "content",
      messageType: "message_type",
      gamePayload: "game_payload",
      attachmentStorageId: "attachment_storage_id",
      attachmentUrl: "attachment_url",
      thumbnailUrl: "thumbnail_url",
      attachmentMimeType: "attachment_mime_type",
      attachmentDeletedAt: "attachment_deleted_at",
      fileName: "file_name",
      fileSize: "file_size",
      audioTranscription: "audio_transcription",
      audioWaveform: "audio_waveform",
      screenEffect: "screen_effect",
      replyToMessageId: "reply_to_message_id",
      editedAt: "edited_at",
      editCount: "edit_count",
      forwardedFromMessageId: "forwarded_from_message_id",
      expiresAt: "expires_at",
      sharedContactUserId: "shared_contact_user_id",
      pollOptions: "poll_options",
      status: "status",
      deliveredAt: "delivered_at",
      readAt: "read_at",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  reactions: {
    table: "convosphere_reactions",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      messageId: "message_id",
      userId: "user_id",
      emoji: "emoji",
      createdAt: "created_at_ms",
    },
  },
  mediaAssets: {
    table: "convosphere_media_assets",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      ownerUserId: "owner_user_id",
      chatId: "chat_id",
      clientUploadId: "client_upload_id",
      storageId: "storage_id",
      storageBucket: "storage_bucket",
      storagePath: "storage_path",
      thumbnailStorageId: "thumbnail_storage_id",
      thumbnailBucket: "thumbnail_bucket",
      thumbnailPath: "thumbnail_path",
      fileName: "file_name",
      mimeType: "mime_type",
      mediaKind: "media_kind",
      purpose: "purpose",
      sizeBytes: "size_bytes",
      width: "width",
      height: "height",
      durationMs: "duration_ms",
      uploadStatus: "upload_status",
      scanStatus: "scan_status",
      transcodeStatus: "transcode_status",
      thumbnailStatus: "thumbnail_status",
      processingStatus: "processing_status",
      processingDetails: "processing_details",
      deliveryUrl: "delivery_url",
      cdnUrl: "cdn_url",
      thumbnailUrl: "thumbnail_url",
      uploadExpiresAt: "upload_expires_at",
      bytesReserved: "bytes_reserved",
      completedAt: "completed_at",
      deletedAt: "deleted_at",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  friends: {
    table: "convosphere_friends",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      requesterId: "requester_id",
      addresseeId: "addressee_id",
      status: "status",
      requestedAt: "requested_at",
      respondedAt: "responded_at",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  blocks: {
    table: "convosphere_blocks",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      blockerId: "blocker_id",
      blockedUserId: "blocked_user_id",
      reason: "reason",
      createdAt: "created_at_ms",
    },
  },
  stories: {
    table: "convosphere_stories",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      authorId: "author_id",
      mediaAssetId: "media_asset_id",
      mediaUrl: "media_url",
      mediaType: "media_type",
      caption: "caption",
      layout: "layout",
      audienceMode: "audience_mode",
      audienceUserIds: "audience_user_ids",
      reactions: "reactions",
      expiresAt: "expires_at",
      deletedAt: "deleted_at",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  storyViews: {
    table: "convosphere_story_views",
    orderColumn: "viewed_at",
    columns: {
      id: "id",
      storyId: "story_id",
      viewerId: "viewer_id",
      viewedAt: "viewed_at",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  chatPreferences: {
    table: "convosphere_chat_preferences",
    orderColumn: "updated_at_ms",
    columns: {
      id: "id",
      chatId: "chat_id",
      userId: "user_id",
      themeId: "theme_id",
      backgroundImageStorageId: "background_image_storage_id",
      notificationTone: "notification_tone",
      ringtoneTone: "ringtone_tone",
      isArchived: "is_archived",
      isLocked: "is_locked",
      isPinned: "is_pinned",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  deviceKeys: {
    table: "convosphere_device_keys",
    orderColumn: "last_seen_at",
    columns: {
      id: "id",
      userId: "user_id",
      deviceId: "device_id",
      deviceName: "device_name",
      publicKey: "public_key",
      publicKeyFingerprint: "public_key_fingerprint",
      trustedAt: "trusted_at",
      verifiedAt: "verified_at",
      revokedAt: "revoked_at",
      lastSeenAt: "last_seen_at",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  keyChangeEvents: {
    table: "convosphere_key_change_events",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      userId: "user_id",
      deviceId: "device_id",
      deviceName: "device_name",
      previousPublicKeyFingerprint: "previous_public_key_fingerprint",
      nextPublicKeyFingerprint: "next_public_key_fingerprint",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  contactKeyVerifications: {
    table: "convosphere_contact_key_verifications",
    orderColumn: "updated_at_ms",
    columns: {
      id: "id",
      userId: "user_id",
      targetUserId: "target_user_id",
      targetPublicKeyFingerprint: "target_public_key_fingerprint",
      securityCode: "security_code",
      verificationMechanism: "verification_mechanism",
      securityCodeVersion: "security_code_version",
      verifiedDeviceId: "verified_device_id",
      verifiedAt: "verified_at",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  starredMessages: {
    table: "convosphere_starred_messages",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      userId: "user_id",
      messageId: "message_id",
      chatId: "chat_id",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  calls: {
    table: "convosphere_calls",
    orderColumn: "started_at",
    columns: {
      id: "id",
      chatId: "chat_id",
      startedBy: "started_by",
      mode: "mode",
      status: "status",
      connectionMode: "connection_mode",
      sfuRoomId: "sfu_room_id",
      sfuJoinUrl: "sfu_join_url",
      sfuProvider: "sfu_provider",
      maxParticipants: "max_participants",
      acceptedAt: "accepted_at",
      endedReason: "ended_reason",
      lastQuality: "last_quality",
      lastQualityAt: "last_quality_at",
      startedAt: "started_at",
      endedAt: "ended_at",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  callParticipants: {
    table: "convosphere_call_participants",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      callId: "call_id",
      userId: "user_id",
      status: "status",
      joinedAt: "joined_at",
      lastSeenAt: "last_seen_at",
      quality: "quality",
      rttMs: "rtt_ms",
      packetLoss: "packet_loss",
      audioEnabled: "audio_enabled",
      videoEnabled: "video_enabled",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  callSignals: {
    table: "convosphere_call_signals",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      callSessionId: "call_id",
      callId: "call_id",
      chatId: "chat_id",
      senderId: "sender_id",
      targetUserId: "target_user_id",
      signalType: "signal_type",
      payload: "payload",
      createdAt: "created_at_ms",
    },
  },
  reports: {
    table: "convosphere_reports",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      reporterId: "reporter_id",
      reportedUserId: "reported_user_id",
      chatId: "chat_id",
      messageId: "message_id",
      storyId: "story_id",
      category: "category",
      details: "details",
      status: "status",
      priorityScore: "priority_score",
      spamScore: "spam_score",
      blockEvasionScore: "block_evasion_score",
      evidenceSummary: "evidence_summary",
      reviewerId: "reviewer_id",
      reviewerNote: "reviewer_note",
      resolvedAt: "resolved_at",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  auditLogs: {
    table: "convosphere_audit_logs",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      actorUserId: "actor_user_id",
      targetUserId: "target_user_id",
      reportId: "report_id",
      appealId: "appeal_id",
      messageId: "message_id",
      action: "action",
      metadata: "metadata_text",
      createdAt: "created_at_ms",
    },
  },
  securityEvents: {
    table: "convosphere_security_events",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      actorUserId: "actor_user_id",
      subjectUserId: "subject_user_id",
      eventType: "event_type",
      severity: "severity",
      ipHash: "ip_hash",
      userAgentHash: "user_agent_hash",
      botScore: "bot_score",
      action: "action",
      reasons: "reasons",
      sessionTokenHash: "session_token_hash",
      emailHash: "email_hash",
      metadata: "metadata_text",
      createdAt: "created_at_ms",
    },
  },
  moderationSignals: {
    table: "convosphere_moderation_signals",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      subjectUserId: "subject_user_id",
      reporterId: "reporter_id",
      reportId: "report_id",
      chatId: "chat_id",
      messageId: "message_id",
      signalType: "signal_type",
      severity: "severity",
      score: "score",
      reasons: "reasons",
      status: "status",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  moderationAppeals: {
    table: "convosphere_moderation_appeals",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      userId: "user_id",
      reportId: "report_id",
      targetType: "target_type",
      reason: "reason",
      status: "status",
      reviewerId: "reviewer_id",
      reviewerNote: "reviewer_note",
      resolvedAt: "resolved_at",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  rateLimitBuckets: {
    table: "convosphere_rate_limit_buckets",
    orderColumn: "updated_at_ms",
    columns: {
      id: "id",
      scope: "scope",
      subject: "subject",
      count: "count",
      limit: "limit_count",
      windowStartedAt: "window_started_at",
      windowMs: "window_ms",
      blockedUntil: "blocked_until",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  securityDrills: {
    table: "convosphere_security_drills",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      drillType: "drill_type",
      status: "status",
      title: "title",
      scope: "scope",
      summary: "summary",
      evidenceUrl: "evidence_url",
      dueAt: "due_at",
      completedAt: "completed_at",
      createdBy: "created_by",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  settings: {
    table: "convosphere_settings",
    jsonColumn: "settings",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      userId: "user_id",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  qrLoginRequests: {
    table: "convosphere_qr_login_requests",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      secret: "secret",
      status: "status",
      requesterDeviceId: "requester_device_id",
      requesterDeviceName: "requester_device_name",
      requesterUserAgent: "requester_user_agent",
      requesterPlatform: "requester_platform",
      requesterOrigin: "requester_origin",
      approvedUserId: "approved_user_id",
      approverDeviceId: "approver_device_id",
      approverDeviceName: "approver_device_name",
      expiresAt: "expires_at",
      approvedAt: "approved_at",
      claimedAt: "claimed_at",
      createdAt: "created_at_ms",
      updatedAt: "updated_at_ms",
    },
  },
  functionEvents: {
    table: "convosphere_function_events",
    orderColumn: "created_at_ms",
    columns: {
      id: "id",
      path: "path",
      args: "args",
      userId: "user_id",
      createdAt: "created_at_ms",
    },
  },
};

function storeFor(tableName: string) {
  const store = storeConfigs[tableName];
  if (!store) throw new Error(`No real table mapping exists for ${tableName}.`);
  return store;
}

function toDbRow(store: StoreConfig, data: Json, existing?: Json) {
  const row: Json = {};
  const metadata = { ...(existing?.metadata as Json | undefined) };
  for (const [key, value] of Object.entries(data)) {
    const column = store.columns[key];
    if (column) {
      row[column] = value;
    } else {
      metadata[key] = value;
    }
  }
  if (store.jsonColumn) {
    const jsonPayload = { ...metadata };
    for (const key of Object.keys(store.columns)) {
      delete jsonPayload[key];
    }
    row[store.jsonColumn] = jsonPayload;
  } else if (Object.keys(metadata).length > 0) {
    row.metadata = metadata;
  }
  return row;
}

function fromDbRow(store: StoreConfig, row: Json | null | undefined) {
  if (!row) return null;
  const metadata = ((store.jsonColumn ? row[store.jsonColumn] : row.metadata) ?? {}) as Json;
  const data: Json = { ...metadata };
  for (const [key, column] of Object.entries(store.columns)) {
    if (column in row) {
      data[key] = row[column];
    }
  }
  return data;
}

function ok(req: Request, result: unknown) {
  return new Response(JSON.stringify({ result }), {
    headers: { ...getCorsHeaders(req), "content-type": "application/json" },
  });
}

function fail(req: Request, message: string, status = 400) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...getCorsHeaders(req), "content-type": "application/json" },
  });
}

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function publicUser(row: Json) {
  return {
    id: row.id,
    email: row.email ?? "",
    username: row.username ?? "",
    displayName: row.displayName ?? row.username ?? "ConvoSphere User",
    googleConnected: Boolean(row.googleConnected),
    youtubeConnected: Boolean(row.youtubeConnectedAt || row.youtubeAccessToken),
    youtubeConnectedAt: row.youtubeConnectedAt ?? null,
    bio: row.bio ?? "",
    avatarUrl: row.avatarUrl ?? "",
    virtualNumber: row.virtualNumber ?? "",
    phoneVerified: Boolean(row.phoneVerified),
    termsAccepted: Boolean(row.termsAcceptedAt),
    privacyAccepted: Boolean(row.privacyAcceptedAt),
    enrollmentCompleted: Boolean(row.enrollmentCompletedAt && row.virtualNumber),
    statusMessage: row.statusMessage ?? "",
    accentColor: row.accentColor ?? "#22d3ee",
    theme: row.theme ?? "dark",
    language: row.language ?? "en",
    role: row.role ?? "user",
    moderationStatus: row.moderationStatus ?? "clear",
    restrictedUntil: row.restrictedUntil ?? null,
    moderationNote: row.moderationNote ?? "",
    publicKey: row.publicKey ?? "",
    publicKeyFingerprint: row.publicKeyFingerprint ?? "",
    publicKeyDeviceId: row.publicKeyDeviceId ?? "",
    publicKeyUpdatedAt: row.publicKeyUpdatedAt ?? null,
    lastSeenAt: row.lastSeenAt ?? nowMs(),
    isOnline: Boolean(row.isOnline ?? true),
    createdAt: row.createdAt ?? nowMs(),
    updatedAt: row.updatedAt ?? nowMs(),
  };
}

async function insertRecord(tableName: string, data: Json) {
  const id = String(data.id ?? uuid());
  const timestamped = { ...data, id, createdAt: data.createdAt ?? nowMs(), updatedAt: nowMs() };
  const store = storeFor(tableName);
  const { data: row, error } = await supabase
    .from(store.table)
    .insert(toDbRow(store, timestamped))
    .select("*")
    .single();
  if (error) throw error;
  return fromDbRow(store, row as Json) as Json;
}

async function updateRecord(tableName: string, id: string, patch: Json) {
  const existing = await getRecord(tableName, id);
  if (!existing) return null;
  const data = { ...existing, ...patch, id, updatedAt: nowMs() };
  const store = storeFor(tableName);
  const { error } = await supabase
    .from(store.table)
    .update(toDbRow(store, data, existing))
    .eq("id", id);
  if (error) throw error;
  return data;
}

async function deleteRecord(tableName: string, id: string) {
  const store = storeFor(tableName);
  const { error } = await supabase.from(store.table).delete().eq("id", id);
  if (error) throw error;
  return { ok: true, id };
}

async function getRecord(tableName: string, id: string) {
  const store = storeFor(tableName);
  const { data, error } = await supabase
    .from(store.table)
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return fromDbRow(store, data as Json | null);
}

async function findRecord(tableName: string, key: string, value: unknown) {
  const store = storeFor(tableName);
  const column = store.columns[key];
  const query = column
    ? supabase.from(store.table).select("*").eq(column, value)
    : supabase.from(store.table).select("*").contains(store.jsonColumn ?? "metadata", { [key]: value });
  const { data, error } = await query.limit(1).maybeSingle();
  if (error) throw error;
  return fromDbRow(store, data as Json | null);
}

async function listRecords(tableName: string) {
  const store = storeFor(tableName);
  const { data, error } = await supabase
    .from(store.table)
    .select("*")
    .order(store.orderColumn ?? "created_at_ms", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => fromDbRow(store, row as Json) as Json);
}

function sanitizeStorageSegment(value: unknown, fallback: string) {
  const cleaned = String(value ?? "")
    .trim()
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    ?.replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
  return cleaned || fallback;
}

function mediaStoragePath(userId: string, assetId: string, fileName: unknown) {
  return `${userId}/${assetId}/${sanitizeStorageSegment(fileName, "upload.bin")}`;
}

function thumbnailStoragePath(userId: string, assetId: string) {
  return `${userId}/${assetId}/thumbnail.webp`;
}

async function getUserMediaUsage(userId: string) {
  const assets = (await listRecords("mediaAssets")).filter((asset) => asset.ownerUserId === userId && !asset.deletedAt);
  const bytesUsed = assets
    .filter((asset) => asset.uploadStatus === "uploaded")
    .reduce((total, asset) => total + Number(asset.sizeBytes ?? 0), 0);
  const bytesReserved = assets
    .filter((asset) => asset.uploadStatus === "pending" || asset.uploadStatus === "uploading")
    .reduce((total, asset) => total + Number(asset.bytesReserved ?? asset.sizeBytes ?? 0), 0);
  return {
    bytesUsed,
    bytesReserved,
    bytesQuota: MEDIA_QUOTA_BYTES,
    bytesAvailable: Math.max(0, MEDIA_QUOTA_BYTES - bytesUsed - bytesReserved),
    assetCount: assets.filter((asset) => asset.uploadStatus === "uploaded").length,
    updatedAt: nowMs(),
  };
}

async function ensureChatMembership(chatId: unknown, userId: string) {
  if (!chatId) return true;
  const members = await listRecords("chatMembers");
  return members.some((member) => member.chatId === chatId && member.userId === userId);
}

async function createSignedUpload(bucket: string, path: string) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path);
  if (error) throw error;
  return data;
}

async function createSignedReadUrl(bucket: string, path: string | null | undefined) {
  if (!path) return "";
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, MEDIA_SIGNED_READ_TTL_SECONDS);
  if (error) throw error;
  return data?.signedUrl ?? "";
}

async function cleanupExpiredMediaUploads() {
  const { data, error } = await supabase.rpc("convosphere_cleanup_expired_media_uploads");
  if (error) throw error;
  return Number(data ?? 0);
}

async function listMessagesPage(chatId: string, limit: number, before?: number) {
  let query = supabase
    .from("convosphere_messages")
    .select("*")
    .eq("chat_id", chatId)
    .order("created_at_ms", { ascending: false })
    .limit(limit + 1);
  if (before) {
    query = query.lt("created_at_ms", before);
  }
  const { data, error } = await query;
  if (error) throw error;
  const store = storeFor("messages");
  const rows = (data ?? []).map((row) => fromDbRow(store, row as Json) as Json);
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit).reverse();
  return { messages: page, hasMore };
}

async function userFromSession(sessionToken?: unknown) {
  if (typeof sessionToken !== "string" || !sessionToken) return null;
  const tokenHash = await sha256Hex(sessionToken);
  const { data: session, error } = await supabase
    .from("convosphere_sessions")
    .select("user_id, expires_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (error) throw error;
  if (!session || Date.parse(session.expires_at) <= Date.now()) return null;
  const user = await getRecord("users", session.user_id);
  return user && hasCompletedEnrollment(user) ? publicUser(user) : null;
}

async function createSession(userId: string, authProvider?: string, authProviderSubject?: string) {
  const token = uuid() + uuid().replaceAll("-", "");
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
  const { error } = await supabase.from("convosphere_sessions").insert({
    token_hash: tokenHash,
    user_id: userId,
    auth_provider: authProvider ?? null,
    auth_provider_subject: authProviderSubject ?? null,
    expires_at: expiresAt,
  });
  if (error) throw error;
  return token;
}


function isVerifiedSupabaseEmail(authUser: any) {
  return Boolean(authUser?.email_confirmed_at || authUser?.app_metadata?.provider === "google");
}

function isVerifiedSupabasePhone(authUser: any) {
  return Boolean(authUser?.phone && authUser?.phone_confirmed_at);
}

function hasCompletedEnrollment(user: Json) {
  return Boolean(
    user.virtualNumber &&
    user.phoneVerified &&
    user.termsAcceptedAt &&
    user.privacyAcceptedAt &&
    user.enrollmentCompletedAt
  );
}

function enrollmentStatus(user: Json, authUser: any) {
  return {
    emailVerified: isVerifiedSupabaseEmail(authUser),
    phoneVerified: Boolean(user.phoneVerified && isVerifiedSupabasePhone(authUser)),
    termsAccepted: Boolean(user.termsAcceptedAt),
    privacyAccepted: Boolean(user.privacyAcceptedAt),
    enrolled: hasCompletedEnrollment(user),
    virtualNumber: hasCompletedEnrollment(user) ? String(user.virtualNumber) : "",
  };
}

function nextConvoNumber() {
  const bytes = new Uint32Array(2);
  crypto.getRandomValues(bytes);
  const digits = String(bytes[0] % 100000).padStart(5, "0") + String(bytes[1] % 100000).padStart(5, "0");
  return "CS-" + digits.slice(0, 5) + "-" + digits.slice(5);
}

async function issueConvoNumber(user: Json) {
  if (String(user.virtualNumber ?? "")) return user;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const virtualNumber = nextConvoNumber();
    const existing = await findRecord("users", "virtualNumber", virtualNumber);
    if (existing) continue;
    try {
      return (await updateRecord("users", String(user.id), {
        virtualNumber,
        enrollmentCompletedAt: nowMs(),
      })) ?? user;
    } catch (error) {
      if (attempt === 11) throw error;
    }
  }
  throw new Error("Could not reserve a ConvoSphere number. Please try again.");
}

async function createVerifiedAppSession(user: Json, authUser: any) {
  if (!hasCompletedEnrollment(user)) {
    return { ok: false, enrollmentRequired: true, enrollment: enrollmentStatus(user, authUser), user: publicUser(user) };
  }
  const sessionToken = await createSession(String(user.id), "supabase", String(authUser.id));
  return { ok: true, sessionToken, user: publicUser(user), enrollment: enrollmentStatus(user, authUser) };
}

async function getSupabaseAuthUser(req: Request) {
  const authorization = req.headers.get("authorization") ?? "";
  const token = authorization.toLowerCase().startsWith("bearer ")
    ? authorization.slice("bearer ".length).trim()
    : "";
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  if (error) return null;
  return data.user ?? null;
}

async function findOrCreateSupabaseProfile(args: Json, authUser: Awaited<ReturnType<typeof getSupabaseAuthUser>>) {
  const subject = authUser?.id ?? String(args.subject ?? "");
  if (!subject) {
    throw new Error("Supabase auth session is required.");
  }
  const email = authUser?.email ?? String(args.email ?? "").trim().toLowerCase();
  const verifiedPhone = isVerifiedSupabasePhone(authUser) ? String(authUser?.phone ?? "") : "";
  const metadata = authUser?.user_metadata ?? {};
  const displayName =
    String(args.displayName ?? metadata.display_name ?? metadata.name ?? "").trim() ||
    email.split("@")[0] ||
    "ConvoSphere User";

  let user = await findRecord("users", "externalAuthSubject", subject);
  if (!user && email) {
    user = await findRecord("users", "email", email);
  }
  if (!user) {
    user = await insertRecord("users", {
      email,
      username: displayName.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, ""),
      displayName,
      externalAuthProvider: "supabase",
      externalAuthSubject: subject,
      googleConnected: authUser?.app_metadata?.provider === "google",
      phone: verifiedPhone,
      phoneVerified: Boolean(verifiedPhone),
      phoneVerifiedAt: verifiedPhone ? nowMs() : null,
      isOnline: true,
      lastSeenAt: nowMs(),
    });
  } else {
    user = (await updateRecord("users", String(user.id), {
      email: user.email ?? email,
      displayName: user.displayName ?? displayName,
      externalAuthProvider: "supabase",
      externalAuthSubject: subject,
      googleConnected: Boolean(user.googleConnected || authUser?.app_metadata?.provider === "google"),
      ...(verifiedPhone ? { phone: verifiedPhone, phoneVerified: true, phoneVerifiedAt: nowMs() } : {}),
      isOnline: true,
      lastSeenAt: nowMs(),
    })) ?? user;
  }

  return user;
}

async function handleAuth(path: string, args: Json, authUser: Awaited<ReturnType<typeof getSupabaseAuthUser>>) {
  if (path === "auth.signUp" || path === "auth.signIn" || path === "auth.signInWithExternalProvider" || path === "googleAuth.signInWithGoogle") {
    if (!authUser) return { ok: false, error: "Complete Supabase authentication before creating a ConvoSphere session." };
    const user = await findOrCreateSupabaseProfile(args, authUser);
    return await createVerifiedAppSession(user, authUser);
  }

  if (path === "auth.getEnrollment") {
    if (!authUser) return { ok: false, error: "A verified Supabase session is required." };
    const user = await findOrCreateSupabaseProfile(args, authUser);
    return { ok: true, enrollment: enrollmentStatus(user, authUser), user: publicUser(user) };
  }

  if (path === "auth.completeEnrollment") {
    if (!authUser) return { ok: false, error: "A verified Supabase session is required." };
    if (!isVerifiedSupabaseEmail(authUser)) {
      return { ok: false, error: "Verify your email address before completing enrollment." };
    }
    if (!isVerifiedSupabasePhone(authUser)) {
      return { ok: false, error: "Verify your mobile number before completing enrollment." };
    }
    if (!args.acceptTerms || !args.acceptPrivacy) {
      return { ok: false, error: "Accept the Terms of Service and Privacy Policy to continue." };
    }

    let user = await findOrCreateSupabaseProfile(args, authUser);
    const acceptedAt = nowMs();
    user = (await updateRecord("users", String(user.id), {
      phone: String(authUser.phone ?? ""),
      phoneVerified: true,
      phoneVerifiedAt: acceptedAt,
      termsAcceptedAt: user.termsAcceptedAt ?? acceptedAt,
      privacyAcceptedAt: user.privacyAcceptedAt ?? acceptedAt,
    })) ?? user;
    user = await issueConvoNumber(user);
    return await createVerifiedAppSession(user, authUser);
  }

  if (path === "auth.restoreSession") {
    return await userFromSession(args.sessionToken);
  }

  if (path === "auth.signOut") {
    if (typeof args.sessionToken === "string") {
      await supabase.from("convosphere_sessions").delete().eq("token_hash", await sha256Hex(args.sessionToken));
    }
    return null;
  }

  return undefined;
}
async function handleUsers(path: string, args: Json) {
  const user = await userFromSession(args.sessionToken);
  if (!user) return path === "users.search" ? [] : null;

  if (path === "users.heartbeat") {
    await updateRecord("users", String(user.id), { isOnline: true, lastSeenAt: nowMs() });
    return null;
  }
  if (path === "users.updateProfile") {
    return publicUser((await updateRecord("users", String(user.id), args)) ?? user);
  }
  if (path === "users.savePublicKey") {
    const now = nowMs();
    const deviceId = String(args.publicKeyDeviceId ?? args.deviceId ?? "");
    const deviceName = String(args.deviceName ?? "Unknown device");
    const publicKey = String(args.publicKey ?? "");
    const publicKeyFingerprint = String(args.publicKeyFingerprint ?? "");
    if (!deviceId || !publicKey || !publicKeyFingerprint) {
      throw new Error("A device id, public key, and fingerprint are required.");
    }
    const previousFingerprint = String(user.publicKeyFingerprint ?? "");
    const updatedUser = (await updateRecord("users", String(user.id), {
      publicKey,
      publicKeyFingerprint,
      publicKeyDeviceId: deviceId,
      publicKeyUpdatedAt: now,
    })) ?? user;
    const existingDevice = (await listRecords("deviceKeys"))
      .find((device) => device.userId === user.id && device.deviceId === deviceId);
    if (existingDevice) {
      await updateRecord("deviceKeys", String(existingDevice.id), {
        deviceName,
        publicKey,
        publicKeyFingerprint,
        lastSeenAt: now,
        revokedAt: null,
      });
    } else {
      await insertRecord("deviceKeys", {
        userId: user.id,
        deviceId,
        deviceName,
        publicKey,
        publicKeyFingerprint,
        trustedAt: null,
        verifiedAt: null,
        revokedAt: null,
        lastSeenAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }
    if (previousFingerprint && previousFingerprint !== publicKeyFingerprint) {
      await insertRecord("keyChangeEvents", {
        userId: user.id,
        deviceId,
        deviceName,
        previousPublicKeyFingerprint: previousFingerprint,
        nextPublicKeyFingerprint: publicKeyFingerprint,
        createdAt: now,
        updatedAt: now,
      });
    }
    return publicUser(updatedUser);
  }
  if (path === "users.search") {
    const search = String(args.search ?? "").toLowerCase();
    const blockedIds = new Set(
      (await listRecords("blocks"))
        .filter((block) => block.blockerId === user.id || block.blockedUserId === user.id)
        .map((block) => String(block.blockerId === user.id ? block.blockedUserId : block.blockerId))
    );
    return (await listRecords("users"))
      .map(publicUser)
      .filter((candidate) => candidate.id !== user.id && !blockedIds.has(String(candidate.id)))
      .filter((candidate) =>
        [candidate.displayName, candidate.username, candidate.email].some((value) =>
          String(value).toLowerCase().includes(search)
        )
      )
      .slice(0, 20);
  }
  if (path === "users.deleteAccount") {
    for (const tableName of ["chatPreferences", "deviceKeys", "keyChangeEvents", "contactKeyVerifications", "starredMessages"]) {
      const records = await listRecords(tableName);
      const owned = records.filter((record) =>
        record.userId === user.id || record.viewerId === user.id
      );
      for (const record of owned) {
        await deleteRecord(tableName, String(record.id));
      }
    }
    await updateRecord("users", String(user.id), { deletedAt: nowMs(), isOnline: false });
    return null;
  }
  if (path === "users.updateYouTubeConnection") {
    return publicUser((await updateRecord("users", String(user.id), {
      youtubeAccessToken: args.accessToken ?? null,
      youtubeRefreshToken: args.refreshToken ?? null,
      youtubeConnectedAt: nowMs(),
      googleConnected: true,
    })) ?? user);
  }
  if (path === "users.removeYouTubeConnection") {
    return publicUser((await updateRecord("users", String(user.id), {
      youtubeAccessToken: null,
      youtubeRefreshToken: null,
      youtubeConnectedAt: null,
      googleConnected: false,
    })) ?? user);
  }
  return undefined;
}

function messageStatusRank(status: string) {
  return ["queued", "sending", "sent", "delivered", "read"].indexOf(status);
}

function serializeParticipant(member: Json, users: Json[]) {
  const user = users.find((candidate) => candidate.id === member.userId) ?? { id: member.userId };
  return {
    id: member.id,
    userId: member.userId,
    role: member.role ?? "member",
    joinedAt: member.joinedAt ?? member.createdAt ?? nowMs(),
    lastReadAt: member.lastReadAt ?? 0,
    typingUntil: member.typingUntil ?? 0,
    user: publicUser(user),
  };
}

function serializeChatSummary(
  chat: Json,
  allMemberships: Json[],
  allMessages: Json[],
  currentUserId: string,
  lastReadAt: number,
  lastMessage?: Json,
  chatPreference?: Json | null
) {
  const chatMembers = allMemberships.filter((member) => member.chatId === chat.id);
  const unreadCount = allMessages.filter(
    (message) =>
      message.chatId === chat.id &&
      message.senderId !== currentUserId &&
      Number(message.createdAt ?? 0) > lastReadAt
  ).length;
  return {
    id: chat.id,
    name: chat.name ?? "",
    description: chat.description ?? "",
    avatarUrl: chat.avatarUrl ?? "",
    isGroup: chat.type === "group",
    createdBy: chat.createdBy ?? "",
    lastMessagePreview: lastMessage?.content ?? chat.lastMessagePreview ?? "",
    lastMessageAt: lastMessage?.createdAt ?? chat.lastMessageAt ?? chat.updatedAt ?? chat.createdAt ?? nowMs(),
    createdAt: chat.createdAt ?? nowMs(),
    updatedAt: chat.updatedAt ?? nowMs(),
    unreadCount,
    participants: chatMembers.map((member) => ({
      id: member.id,
      userId: member.userId,
      role: member.role ?? "member",
      joinedAt: member.joinedAt ?? member.createdAt ?? nowMs(),
      lastReadAt: member.lastReadAt ?? 0,
      typingUntil: member.typingUntil ?? 0,
      user: publicUser({ id: member.userId }),
    })),
    preferences: {
      themeId: chatPreference?.themeId ?? chat.themeId ?? "default",
      backgroundImageStorageId: chatPreference?.backgroundImageStorageId ?? null,
      backgroundImageUrl: "",
      notificationTone: chatPreference?.notificationTone ?? null,
      ringtoneTone: chatPreference?.ringtoneTone ?? null,
      isArchived: Boolean(chatPreference?.isArchived),
      isLocked: Boolean(chatPreference?.isLocked),
      isPinned: Boolean(chatPreference?.isPinned),
    },
  };
}

function serializeMessage(message: Json, users: Json[], currentUserId: string) {
  const sender = users.find((candidate) => candidate.id === message.senderId) ?? { id: message.senderId };
  const isMine = message.senderId === currentUserId;
  return {
    id: message.id,
    chatId: message.chatId,
    senderId: message.senderId,
    clientSendId: message.clientSendId ?? null,
    mediaAssetId: message.mediaAssetId ?? null,
    content: message.content ?? "",
    messageType: message.messageType ?? "text",
    gamePayload: message.gamePayload ?? null,
    attachmentUrl: message.attachmentUrl ?? "",
    thumbnailUrl: message.thumbnailUrl ?? null,
    mediaScanStatus: message.mediaScanStatus ?? null,
    mediaTranscodeStatus: message.mediaTranscodeStatus ?? null,
    mediaThumbnailStatus: message.mediaThumbnailStatus ?? null,
    mediaProcessingStatus: message.mediaProcessingStatus ?? null,
    mediaProcessingDetails: message.mediaProcessingDetails ?? null,
    attachmentMimeType: message.attachmentMimeType ?? null,
    attachmentDeletedAt: message.attachmentDeletedAt ?? null,
    fileName: message.fileName ?? "",
    fileSize: message.fileSize ?? 0,
    audioTranscription: message.audioTranscription ?? null,
    audioWaveform: message.audioWaveform ?? null,
    screenEffect: message.screenEffect ?? null,
    replyToMessageId: message.replyToMessageId ?? null,
    editedAt: message.editedAt ?? null,
    editCount: message.editCount ?? 0,
    forwardedFromMessageId: message.forwardedFromMessageId ?? null,
    expiresAt: message.expiresAt ?? null,
    sharedContact: null,
    pollOptions: Array.isArray(message.pollOptions) ? message.pollOptions : [],
    reactions: [],
    replyPreview: null,
    status: isMine ? message.status ?? "sent" : "read",
    createdAt: message.createdAt ?? nowMs(),
    sender: publicUser(sender),
  };
}

async function isChatMember(userId: string, chatId: string) {
  const members = await listRecords("chatMembers");
  return members.some((member) => member.userId === userId && member.chatId === chatId);
}

async function getChatMember(userId: string, chatId: string) {
  const members = await listRecords("chatMembers");
  return members.find((member) => member.userId === userId && member.chatId === chatId) ?? null;
}

async function requireChatMember(userId: string, chatId: string) {
  if (!chatId) throw new Error("Chat id is required.");
  const member = await getChatMember(userId, chatId);
  if (!member) throw new Error("You are not a member of this chat.");
  return member;
}

async function requireChatRole(userId: string, chatId: string, roles: string[]) {
  const member = await requireChatMember(userId, chatId);
  if (!roles.includes(String(member.role ?? "member"))) {
    throw new Error("You do not have permission to manage this chat.");
  }
  return member;
}

async function requireMessageChatMember(userId: string, messageId: string) {
  if (!messageId) throw new Error("Message id is required.");
  const message = await getRecord("messages", messageId);
  if (!message) throw new Error("Message was not found.");
  await requireChatMember(userId, String(message.chatId ?? ""));
  return message;
}

async function requireStoryAccess(userId: string, storyId: string) {
  if (!storyId) throw new Error("Story id is required.");
  const story = await getRecord("stories", storyId);
  if (!story || story.deletedAt || Number(story.expiresAt ?? 0) <= nowMs()) {
    throw new Error("Story was not found.");
  }
  if (story.authorId === userId) return story;
  const audienceMode = String(story.audienceMode ?? "contacts");
  const audienceUserIds = Array.isArray(story.audienceUserIds) ? story.audienceUserIds.map(String) : [];
  if (audienceMode === "private" && !audienceUserIds.includes(userId)) {
    throw new Error("You do not have access to this story.");
  }
  if (audienceMode === "contacts") {
    const friends = await listRecords("friends");
    const isFriend = friends.some((friend) =>
      friend.status === "accepted" &&
      ((friend.requesterId === userId && friend.addresseeId === story.authorId) ||
        (friend.addresseeId === userId && friend.requesterId === story.authorId))
    );
    if (!isFriend && !audienceUserIds.includes(userId)) {
      throw new Error("You do not have access to this story.");
    }
  }
  return story;
}

function canViewStory(userId: string, story: Json, friends: Json[]) {
  if (story.deletedAt || Number(story.expiresAt ?? 0) <= nowMs()) return false;
  if (story.authorId === userId) return true;
  const audienceMode = String(story.audienceMode ?? "contacts");
  const audienceUserIds = Array.isArray(story.audienceUserIds) ? story.audienceUserIds.map(String) : [];
  if (audienceMode === "public") return true;
  if (audienceMode === "private") return audienceUserIds.includes(userId);
  return audienceUserIds.includes(userId) || friends.some((friend) =>
    friend.status === "accepted" &&
    ((friend.requesterId === userId && friend.addresseeId === story.authorId) ||
      (friend.addresseeId === userId && friend.requesterId === story.authorId))
  );
}

function isModerator(user: Json | null | undefined) {
  return user?.role === "admin" || user?.role === "moderator";
}

function isAdmin(user: Json | null | undefined) {
  return user?.role === "admin";
}

function getTurnIceServers() {
  const meteredApiKey = Deno.env.get("METERED_TURN_API_KEY") ?? "";
  const meteredAppName = Deno.env.get("METERED_APP_NAME") ?? "convosphere";
  const turnUsername = Deno.env.get("TURN_USERNAME") ?? "";
  const turnCredential = Deno.env.get("TURN_CREDENTIAL") ?? Deno.env.get("TURN_PASSWORD") ?? "";
  const turnHost = Deno.env.get("TURN_HOST") ?? "global.relay.metered.ca";
  const stunUrl = Deno.env.get("STUN_URL") ?? "stun:stun.l.google.com:19302";

  if (turnUsername && turnCredential) {
    return [
      { urls: stunUrl },
      { urls: `turn:${turnHost}:80`, username: turnUsername, credential: turnCredential },
      { urls: `turn:${turnHost}:80?transport=tcp`, username: turnUsername, credential: turnCredential },
      { urls: `turn:${turnHost}:443?transport=tcp`, username: turnUsername, credential: turnCredential },
      { urls: `turns:${turnHost}:443?transport=tcp`, username: turnUsername, credential: turnCredential },
    ];
  }

  if (meteredApiKey) {
    return {
      credentialUrl: `https://${meteredAppName}.metered.live/api/v1/turn/credentials?apiKey=${meteredApiKey}`,
    };
  }

  return [{ urls: stunUrl }];
}

async function handleTurn(path: string, args: Json) {
  if (path !== "turn.getCallTransportConfig") return undefined;
  const user = await userFromSession(args.sessionToken);
  if (!user) {
    return {
      iceServers: [{ urls: Deno.env.get("STUN_URL") ?? "stun:stun.l.google.com:19302" }],
      iceTransportPolicy: "all",
      sfuEnabled: false,
      sfuProvider: null,
      sfuJoinUrl: null,
    };
  }

  const configured = getTurnIceServers();
  let iceServers = Array.isArray(configured) ? configured : [{ urls: "stun:stun.relay.metered.ca:80" }];
  if (!Array.isArray(configured) && configured.credentialUrl) {
    try {
      const response = await fetch(configured.credentialUrl);
      if (response.ok) {
        const fetched = await response.json();
        if (Array.isArray(fetched) && fetched.length > 0) iceServers = fetched;
      }
    } catch {
      iceServers = [{ urls: "stun:stun.relay.metered.ca:80" }];
    }
  }

  return {
    iceServers,
    iceTransportPolicy: Deno.env.get("TURN_RELAY_ONLY") === "true" ? "relay" : "all",
    sfuEnabled: Deno.env.get("CALL_SFU_ENABLED") === "true",
    sfuProvider: Deno.env.get("CALL_SFU_PROVIDER") || null,
    sfuJoinUrl: Deno.env.get("CALL_SFU_JOIN_URL") || null,
  };
}

function serializeCallParticipant(participant: Json, users: Json[]) {
  const user = publicUser(users.find((candidate) => candidate.id === participant.userId) ?? { id: participant.userId });
  return {
    ...user,
    callParticipantStatus: participant.status ?? "ringing",
    callQuality: participant.quality ?? "unknown",
    callJoinedAt: participant.joinedAt ?? null,
    callLastSeenAt: participant.lastSeenAt ?? null,
    callRttMs: participant.rttMs ?? null,
    callPacketLoss: participant.packetLoss ?? null,
    callAudioEnabled: participant.audioEnabled ?? null,
    callVideoEnabled: participant.videoEnabled ?? null,
  };
}

function serializeCall(call: Json, participants: Json[], users: Json[], currentUserId: string) {
  return {
    id: call.id,
    chatId: call.chatId,
    startedBy: call.startedBy,
    mode: call.mode ?? "voice",
    status: call.status ?? "ringing",
    connectionMode: call.connectionMode ?? "mesh",
    sfuRoomId: call.sfuRoomId ?? null,
    sfuJoinUrl: call.sfuJoinUrl ?? null,
    sfuProvider: call.sfuProvider ?? null,
    maxParticipants: Number(call.maxParticipants ?? Math.max(2, participants.length)),
    acceptedAt: call.acceptedAt ?? null,
    endedReason: call.endedReason ?? null,
    lastQuality: call.lastQuality ?? "unknown",
    lastQualityAt: call.lastQualityAt ?? null,
    startedAt: call.startedAt ?? call.createdAt ?? nowMs(),
    endedAt: call.endedAt ?? null,
    participants: participants.map((participant) => serializeCallParticipant(participant, users)),
    isIncoming: call.startedBy !== currentUserId,
  };
}

function serializeCallHistory(call: Json, participants: Json[], users: Json[], chats: Json[], currentUserId: string) {
  const chat = chats.find((candidate) => candidate.id === call.chatId) ?? {};
  const participantUsers = participants.map((participant) =>
    publicUser(users.find((candidate) => candidate.id === participant.userId) ?? { id: participant.userId })
  );
  const counterpart = participantUsers.find((participant) => participant.id !== currentUserId) ?? null;
  const startedAt = Number(call.startedAt ?? call.createdAt ?? nowMs());
  const endedAt = call.endedAt ? Number(call.endedAt) : null;
  return {
    id: call.id,
    chatId: call.chatId,
    startedBy: call.startedBy,
    mode: call.mode ?? "voice",
    status: call.status ?? "ringing",
    endedReason: call.endedReason ?? null,
    startedAt,
    endedAt,
    durationSeconds: endedAt ? Math.max(0, Math.floor((endedAt - startedAt) / 1000)) : null,
    direction: call.startedBy === currentUserId ? "outgoing" : "incoming",
    isMissed: call.endedReason === "missed" && call.startedBy !== currentUserId,
    isGroup: chat.type === "group",
    connectionMode: call.connectionMode ?? "mesh",
    participantCount: participants.length,
    lastQuality: call.lastQuality ?? "unknown",
    title: chat.type === "group" ? String(chat.name ?? "Group call") : String(counterpart?.displayName ?? counterpart?.username ?? "ConvoSphere call"),
    subtitle: chat.type === "group" ? `${participants.length} participants` : String(counterpart?.virtualNumber ? `#${counterpart.virtualNumber}` : "Direct call"),
    avatarUrl: chat.type === "group" ? String(chat.avatarUrl ?? "") : String(counterpart?.avatarUrl ?? ""),
    counterpart,
    participants: participantUsers,
  };
}

async function findActiveCall(chatId: string) {
  const calls = await listRecords("calls");
  return calls
    .filter((call) => call.chatId === chatId && (call.status === "ringing" || call.status === "active"))
    .sort((a, b) => Number(b.startedAt ?? 0) - Number(a.startedAt ?? 0))[0] ?? null;
}

async function handleCalls(path: string, args: Json) {
  const user = await userFromSession(args.sessionToken);
  if (!user) return defaultFor(path);
  const userId = String(user.id);
  const users = await listRecords("users");
  const allParticipants = await listRecords("callParticipants");
  const calls = await listRecords("calls");

  if (path === "calls.startCall") {
    const chatId = String(args.chatId ?? "");
    const mode = args.mode === "video" ? "video" : "voice";
    if (!chatId || !(await isChatMember(userId, chatId))) return null;
    const chatMembers = (await listRecords("chatMembers")).filter((member) => member.chatId === chatId);
    const existingActive = await findActiveCall(chatId);
    if (existingActive) {
      const participants = allParticipants.filter((participant) => participant.callId === existingActive.id);
      return serializeCall(existingActive, participants, users, userId);
    }

    const now = nowMs();
    const call = await insertRecord("calls", {
      chatId,
      startedBy: userId,
      mode,
      status: "ringing",
      connectionMode: chatMembers.length > 4 && Deno.env.get("CALL_SFU_ENABLED") === "true" ? "sfu" : "mesh",
      sfuRoomId: null,
      sfuJoinUrl: null,
      sfuProvider: Deno.env.get("CALL_SFU_PROVIDER") || null,
      maxParticipants: Math.max(2, chatMembers.length),
      acceptedAt: null,
      endedReason: null,
      lastQuality: "unknown",
      lastQualityAt: null,
      startedAt: now,
      endedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    const participants: Json[] = [];
    for (const member of chatMembers) {
      participants.push(await insertRecord("callParticipants", {
        callId: call.id,
        userId: member.userId,
        status: member.userId === userId ? "joining" : "ringing",
        joinedAt: member.userId === userId ? now : null,
        lastSeenAt: now,
        quality: "unknown",
        audioEnabled: mode === "voice",
        videoEnabled: mode === "video" && member.userId === userId,
        createdAt: now,
        updatedAt: now,
      }));
    }
    return serializeCall(call, participants, users, userId);
  }

  if (path === "calls.getActiveCall") {
    const chatId = String(args.chatId ?? "");
    if (!chatId || !(await isChatMember(userId, chatId))) return null;
    const call = await findActiveCall(chatId);
    if (!call) return null;
    return serializeCall(call, allParticipants.filter((participant) => participant.callId === call.id), users, userId);
  }

  if (path === "calls.getIncomingCall") {
    const membershipChatIds = (await listRecords("chatMembers"))
      .filter((member) => member.userId === userId)
      .map((member) => member.chatId);
    const incoming = calls
      .filter((call) =>
        call.startedBy !== userId &&
        call.status === "ringing" &&
        membershipChatIds.includes(call.chatId) &&
        allParticipants.some((participant) => participant.callId === call.id && participant.userId === userId && participant.status !== "declined")
      )
      .sort((a, b) => Number(b.startedAt ?? 0) - Number(a.startedAt ?? 0))[0];
    if (!incoming) return null;
    return serializeCall(incoming, allParticipants.filter((participant) => participant.callId === incoming.id), users, userId);
  }

  if (path === "calls.answerCall") {
    const callId = String(args.callSessionId ?? args.callId ?? "");
    const call = calls.find((candidate) => candidate.id === callId);
    if (!call || !(await isChatMember(userId, String(call.chatId)))) return null;
    const now = nowMs();
    const updatedCall = (await updateRecord("calls", callId, {
      status: "active",
      acceptedAt: call.acceptedAt ?? now,
      endedReason: null,
      updatedAt: now,
    })) ?? call;
    const participant = allParticipants.find((entry) => entry.callId === callId && entry.userId === userId);
    if (participant) {
      await updateRecord("callParticipants", String(participant.id), {
        status: "connected",
        joinedAt: participant.joinedAt ?? now,
        lastSeenAt: now,
      });
    }
    const nextParticipants = await listRecords("callParticipants");
    return serializeCall(updatedCall, nextParticipants.filter((entry) => entry.callId === callId), users, userId);
  }

  if (path === "calls.endCall") {
    const callId = String(args.callSessionId ?? args.callId ?? "");
    const call = calls.find((candidate) => candidate.id === callId);
    if (!call || !(await isChatMember(userId, String(call.chatId)))) return null;
    const now = nowMs();
    const reason = call.status === "ringing" && call.startedBy !== userId ? "declined" : call.acceptedAt ? "completed" : "missed";
    const updatedCall = (await updateRecord("calls", callId, {
      status: "ended",
      endedReason: args.reason ?? reason,
      endedAt: now,
      updatedAt: now,
    })) ?? call;
    for (const participant of allParticipants.filter((entry) => entry.callId === callId)) {
      await updateRecord("callParticipants", String(participant.id), {
        status: participant.userId === userId ? "left" : (args.reason ?? reason) === "missed" ? "missed" : participant.status,
        lastSeenAt: now,
      });
    }
    return serializeCall(updatedCall, (await listRecords("callParticipants")).filter((entry) => entry.callId === callId), users, userId);
  }

  if (path === "calls.updateParticipantState") {
    const callId = String(args.callSessionId ?? args.callId ?? "");
    const call = calls.find((candidate) => candidate.id === callId);
    if (!call || !(await isChatMember(userId, String(call.chatId)))) return null;
    const participant = allParticipants.find((entry) => entry.callId === callId && entry.userId === userId);
    if (!participant) return null;
    const quality = String(args.quality ?? participant.quality ?? "unknown");
    await updateRecord("callParticipants", String(participant.id), {
      status: args.status ?? participant.status,
      quality,
      rttMs: args.rttMs ?? participant.rttMs ?? null,
      packetLoss: args.packetLoss ?? participant.packetLoss ?? null,
      jitterMs: args.jitterMs ?? participant.jitterMs ?? null,
      audioLevel: args.audioLevel ?? participant.audioLevel ?? null,
      networkType: args.networkType ?? participant.networkType ?? null,
      audioEnabled: args.audioEnabled ?? participant.audioEnabled ?? null,
      videoEnabled: args.videoEnabled ?? participant.videoEnabled ?? null,
      lastSeenAt: nowMs(),
    });
    await updateRecord("calls", callId, { lastQuality: quality, lastQualityAt: nowMs() });
    return { ok: true };
  }

  if (path === "calls.listHistory") {
    const membershipChatIds = (await listRecords("chatMembers"))
      .filter((member) => member.userId === userId)
      .map((member) => member.chatId);
    const chats = await listRecords("chats");
    return calls
      .filter((call) => membershipChatIds.includes(call.chatId))
      .sort((a, b) => Number(b.startedAt ?? 0) - Number(a.startedAt ?? 0))
      .slice(0, 100)
      .map((call) =>
        serializeCallHistory(
          call,
          allParticipants.filter((participant) => participant.callId === call.id),
          users,
          chats,
          userId
        )
      );
  }

  if (path === "calls.listSignals") {
    const callId = String(args.callSessionId ?? args.callId ?? "");
    const call = calls.find((candidate) => candidate.id === callId);
    if (!call || !(await isChatMember(userId, String(call.chatId)))) return [];
    return (await listRecords("callSignals"))
      .filter((signal) => signal.callId === callId && signal.targetUserId === userId)
      .sort((a, b) => Number(a.createdAt ?? 0) - Number(b.createdAt ?? 0));
  }

  if (path === "calls.syncMediaRoom") {
    const chatId = String(args.chatId ?? "");
    await requireChatMember(userId, chatId);
    return {
      ok: true,
      chatId,
      currentMediaUrl: args.currentMediaUrl ?? null,
      mediaType: args.mediaType ?? null,
      playbackState: args.playbackState ?? "paused",
      timestamp: Number(args.timestamp ?? 0),
      updatedBy: userId,
      updatedAt: nowMs(),
    };
  }

  return undefined;
}

async function handleChats(path: string, args: Json) {
  const user = await userFromSession(args.sessionToken);
  if (!user) return path.includes("list") ? [] : null;
  const userId = String(user.id);

  if (path === "chats.list") {
    const allMemberships = await listRecords("chatMembers");
    const memberships = allMemberships.filter((member) => member.userId === userId);
    const chats = await listRecords("chats");
    const messages = await listRecords("messages");
    const chatPreferences = (await listRecords("chatPreferences"))
      .filter((preference) => preference.userId === userId);
    return chats
      .filter((chat) => memberships.some((member) => member.chatId === chat.id))
      .map((chat) => {
        const member = memberships.find((entry) => entry.chatId === chat.id);
        const chatMessages = messages
          .filter((message) => message.chatId === chat.id)
          .sort((a, b) => Number(a.createdAt ?? 0) - Number(b.createdAt ?? 0));
        const lastMessage = chatMessages.at(-1);
        const chatPreference = chatPreferences.find((preference) => preference.chatId === chat.id) ?? null;
        return serializeChatSummary(chat, allMemberships, messages, userId, Number(member?.lastReadAt ?? 0), lastMessage, chatPreference);
      });
  }

  if (path === "chats.createDirect") {
    const otherUserId = String(args.targetUserId ?? args.otherUserId ?? args.userId ?? "");
    if (!otherUserId || otherUserId === userId) throw new Error("Choose another user to chat with.");
    const targetUser = await getRecord("users", otherUserId);
    if (!targetUser || targetUser.deletedAt) throw new Error("That user could not be found.");
    const existing = (await listRecords("chats")).find((chat) => chat.type === "direct" && chat.directKey === [userId, otherUserId].sort().join(":"));
    if (existing) return { chatId: existing.id, chat: existing };
    const chat = await insertRecord("chats", {
      type: "direct",
      directKey: [userId, otherUserId].sort().join(":"),
      createdBy: userId,
      updatedAt: nowMs(),
    });
    await insertRecord("chatMembers", { chatId: chat.id, userId, role: "member", joinedAt: nowMs(), lastReadAt: 0 });
    if (otherUserId) await insertRecord("chatMembers", { chatId: chat.id, userId: otherUserId, role: "member", joinedAt: nowMs(), lastReadAt: 0 });
    return { chatId: chat.id, chat };
  }

  if (path === "chats.createGroup") {
    const memberIds = Array.isArray(args.memberIds) ? args.memberIds.map(String) : [];
    const users = await listRecords("users");
    const allowedMemberIds = new Set(users.filter((candidate) => !candidate.deletedAt).map((candidate) => String(candidate.id)));
    const chat = await insertRecord("chats", {
      type: "group",
      name: String(args.name ?? "New group"),
      createdBy: userId,
      updatedAt: nowMs(),
    });
    for (const memberId of [...new Set([userId, ...memberIds])].filter((memberId) => allowedMemberIds.has(memberId))) {
      await insertRecord("chatMembers", { chatId: chat.id, userId: memberId, role: memberId === userId ? "admin" : "member", joinedAt: nowMs(), lastReadAt: 0 });
    }
    return { chatId: chat.id, chat };
  }

  if (path === "chats.listMessages") {
    const chatId = String(args.chatId ?? "");
    const members = (await listRecords("chatMembers")).filter((member) => member.chatId === chatId);
    if (!members.some((member) => member.userId === userId)) {
      return { messages: [], hasMore: false, nextCursor: null, members: [], typingUsers: [], mediaRoom: null };
    }
    const users = await listRecords("users");
    const limit = Math.max(1, Math.min(100, Number(args.limit ?? 50)));
    const before = Number(args.before ?? args.cursor ?? args.beforeCreatedAt ?? 0) || undefined;
    const page = await listMessagesPage(chatId, limit, before);
    const messages = page.messages.map((message) => serializeMessage(message, users, userId));
    const typingUsers = members
      .filter((member) => member.userId !== userId && Number(member.typingUntil ?? 0) > nowMs())
      .map((member) => publicUser(users.find((candidate) => candidate.id === member.userId) ?? { id: member.userId }).displayName);
    return {
      messages,
      hasMore: page.hasMore,
      nextCursor: page.hasMore && messages.length ? messages[0].createdAt : null,
      members: members.map((member) => serializeParticipant(member, users)),
      typingUsers,
      mediaRoom: null,
      activeCall: await handleCalls("calls.getActiveCall", { sessionToken: args.sessionToken, chatId }),
    };
  }

  if (path === "chats.sendMessage") {
    const chatId = String(args.chatId ?? "");
    await requireChatMember(userId, chatId);
    if (args.replyToMessageId) {
      const reply = await requireMessageChatMember(userId, String(args.replyToMessageId));
      if (reply.chatId !== chatId) throw new Error("Reply target is not in this chat.");
    }
    if (args.forwardedFromMessageId) {
      await requireMessageChatMember(userId, String(args.forwardedFromMessageId));
    }
    if (args.mediaAssetId) {
      const asset = await getRecord("mediaAssets", String(args.mediaAssetId));
      if (!asset || asset.ownerUserId !== userId || (asset.chatId && asset.chatId !== chatId)) {
        throw new Error("You do not have access to that media asset.");
      }
    }
    const existing = args.clientSendId
      ? (await listRecords("messages")).find((message) => message.senderId === userId && message.clientSendId === args.clientSendId)
      : null;
    if (existing) {
      const serialized = serializeMessage(existing, await listRecords("users"), userId);
      return { ok: true, messageId: serialized.id, deduped: true, message: serialized };
    }
    const message = await insertRecord("messages", {
      chatId,
      senderId: userId,
      clientSendId: args.clientSendId ?? null,
      content: args.content ?? args.body ?? args.text ?? "",
      messageType: args.messageType ?? args.type ?? "text",
      gamePayload: args.gamePayload ?? null,
      mediaAssetId: args.mediaAssetId ?? null,
      attachmentStorageId: args.attachmentStorageId ?? null,
      attachmentUrl: args.attachmentUrl ?? "",
      attachmentMimeType: args.attachmentMimeType ?? null,
      fileName: args.fileName ?? "",
      fileSize: Number(args.fileSize ?? 0),
      audioTranscription: args.audioTranscription ?? null,
      audioWaveform: args.audioWaveform ?? null,
      screenEffect: args.screenEffect ?? null,
      replyToMessageId: args.replyToMessageId ?? null,
      forwardedFromMessageId: args.forwardedFromMessageId ?? null,
      sharedContactUserId: args.sharedContactUserId ?? null,
      pollOptions: args.pollOptions ?? [],
      expiresAt: args.expiresInSeconds ? nowMs() + Number(args.expiresInSeconds) * 1000 : null,
      status: "sent",
      createdAt: nowMs(),
      updatedAt: nowMs(),
    });
    if (message.chatId) {
      await updateRecord("chats", String(message.chatId), {
        lastMessageId: message.id,
        lastMessagePreview: message.content,
        lastMessageAt: message.createdAt,
        updatedAt: nowMs(),
      });
    }
    const serialized = serializeMessage(message, await listRecords("users"), userId);
    return { ok: true, messageId: serialized.id, message: serialized };
  }

  if (path === "chats.listMessageEdits") return [];
  if (path === "chats.markDelivered" || path === "chats.markRead") {
    const chatId = String(args.chatId ?? "");
    await requireChatMember(userId, chatId);
    const nextStatus = path === "chats.markRead" ? "read" : "delivered";
    const messages = (await listRecords("messages")).filter((message) => message.chatId === chatId && message.senderId !== userId);
    const updatedMessageIds: string[] = [];
    for (const message of messages) {
      if (messageStatusRank(String(message.status ?? "sent")) < messageStatusRank(nextStatus)) {
        await updateRecord("messages", String(message.id), { status: nextStatus, [`${nextStatus}At`]: nowMs() });
        updatedMessageIds.push(String(message.id));
      }
    }
    const member = (await listRecords("chatMembers")).find((entry) => entry.chatId === chatId && entry.userId === userId);
    if (member) {
      await updateRecord("chatMembers", String(member.id), {
        lastReadAt: path === "chats.markRead" ? nowMs() : member.lastReadAt ?? 0,
      });
    }
    return { ok: true, chatId, status: nextStatus, messageIds: updatedMessageIds };
  }
  if (path === "chats.setTyping") {
    const chatId = String(args.chatId ?? "");
    const member = await requireChatMember(userId, chatId);
    if (member) {
      await updateRecord("chatMembers", String(member.id), {
        typingUntil: args.isTyping ? nowMs() + 6000 : 0,
      });
    }
    return { ok: true, chatId, userId, isTyping: Boolean(args.isTyping) };
  }
  if (["chats.markMediaCached"].includes(path)) return { ok: true };
  if (["chats.reactToMessage", "chats.voteOnPoll", "chats.editMessage", "chats.startGame", "chats.makeGameMove"].includes(path)) {
    return await genericWrite(path, args, userId);
  }
  return undefined;
}

function isQrExpired(request: Json) {
  return Number(request.expiresAt ?? 0) <= nowMs();
}

function qrMatches(request: Json | null, secret: string) {
  return Boolean(request && request.secret === secret);
}

const QR_LOGIN_TTL_MS = 1000 * 60;

async function handleQrLogin(path: string, args: Json, authUser: Awaited<ReturnType<typeof getSupabaseAuthUser>>) {
  if (path === "qrLogin.createQrLoginRequest") {
    const requestedSecret = String(args.secret ?? "");
    const requestId = String(args.requestId ?? uuid());
    const secret = requestedSecret.length >= 48 ? requestedSecret : uuid() + uuid().replaceAll("-", "");
    const expiresAt = nowMs() + QR_LOGIN_TTL_MS;
    const request = await insertRecord("qrLoginRequests", {
      id: requestId,
      secret,
      status: "pending",
      requesterDeviceId: String(args.requesterDeviceId ?? ""),
      requesterDeviceName: String(args.requesterDeviceName ?? "Web browser"),
      requesterUserAgent: String(args.requesterUserAgent ?? ""),
      requesterPlatform: String(args.requesterPlatform ?? ""),
      requesterOrigin: String(args.requesterOrigin ?? ""),
      expiresAt,
    });
    return {
      requestId: request.id,
      secret,
      expiresAt,
      status: "pending",
    };
  }

  if (path === "qrLogin.getQrLoginStatus") {
    const requestId = String(args.requestId ?? "");
    const secret = String(args.secret ?? "");
    const request = await getRecord("qrLoginRequests", requestId);
    if (!qrMatches(request, secret)) return { status: "expired" };
    if (isQrExpired(request)) return { status: "expired" };
    return {
      status: request.status ?? "pending",
      expiresAt: request.expiresAt,
    };
  }

  if (path === "qrLogin.getQrLoginPreview") {
    const user = await userFromSession(args.sessionToken);
    if (!user) return { ok: false, reason: "not signed in" };
    const requestId = String(args.requestId ?? "");
    const secret = String(args.secret ?? "");
    const request = await getRecord("qrLoginRequests", requestId);
    if (!qrMatches(request, secret)) return { ok: false, reason: "invalid" };
    if (isQrExpired(request)) return { ok: false, reason: "expired" };
    return {
      ok: true,
      requesterDeviceId: request.requesterDeviceId ?? "",
      requesterDeviceName: request.requesterDeviceName ?? "Web browser",
      requesterUserAgent: request.requesterUserAgent ?? "",
      requesterPlatform: request.requesterPlatform ?? "",
      requesterOrigin: request.requesterOrigin ?? "",
      expiresAt: request.expiresAt,
    };
  }

  if (path === "qrLogin.approveQrLogin") {
    const user = await userFromSession(args.sessionToken);
    if (!user) throw new Error("Sign in before approving QR login.");
    if (!authUser || String(authUser.id) !== String(user.externalAuthSubject ?? "")) {
      throw new Error("Confirm your account password before linking a new device.");
    }
    const recentlySignedInAt = Date.parse(String(authUser.last_sign_in_at ?? ""));
    if (!Number.isFinite(recentlySignedInAt) || nowMs() - recentlySignedInAt > 2 * 60 * 1000) {
      throw new Error("Re-enter your password to confirm this one-time device link.");
    }
    const requestId = String(args.requestId ?? "");
    const secret = String(args.secret ?? "");
    const request = await getRecord("qrLoginRequests", requestId);
    if (!qrMatches(request, secret)) throw new Error("Invalid QR login code.");
    if (isQrExpired(request)) throw new Error("QR login code expired.");
    await updateRecord("qrLoginRequests", requestId, {
      status: "approved",
      approvedUserId: user.id,
      approverDeviceId: String(args.approverDeviceId ?? ""),
      approverDeviceName: String(args.approverDeviceName ?? "Mobile device"),
      approvedAt: nowMs(),
    });
    return {
      ok: true,
      displayName: user.displayName,
    };
  }

  if (path === "qrLogin.claimQrLogin") {
    const requestId = String(args.requestId ?? "");
    const secret = String(args.secret ?? "");
    const request = await getRecord("qrLoginRequests", requestId);
    if (!qrMatches(request, secret)) throw new Error("Invalid QR login code.");
    if (isQrExpired(request)) throw new Error("QR login code expired.");
    if (request.status !== "approved" || !request.approvedUserId) {
      throw new Error("QR login has not been approved yet.");
    }
    const user = await getRecord("users", String(request.approvedUserId));
    if (!user) throw new Error("Approved account could not be found.");
    const sessionToken = await createSession(String(user.id), "qr", String(request.id));
    await updateRecord("qrLoginRequests", requestId, {
      status: "claimed",
      claimedAt: nowMs(),
    });
    return {
      ok: true,
      sessionToken,
      user: publicUser(user),
    };
  }

  return undefined;
}

async function handleMedia(path: string, args: Json) {
  const user = await userFromSession(args.sessionToken);
  if (!user) return path === "media.getUsage" ? null : { ok: false, error: "Sign in before uploading media." };
  const userId = String(user.id);

  if (path === "media.getUsage") {
    const usage = await getUserMediaUsage(userId);
    return {
      ...usage,
      usedBytes: usage.bytesUsed,
      quotaBytes: usage.bytesQuota,
    };
  }

  if (path === "media.cleanupExpiredUploads") {
    return { ok: true, deletedCount: await cleanupExpiredMediaUploads() };
  }

  if (path === "media.requestUpload") {
    await cleanupExpiredMediaUploads();
    const sizeBytes = Number(args.sizeBytes ?? 0);
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      throw new Error("Upload size is required.");
    }
    if (sizeBytes > MAX_MEDIA_UPLOAD_BYTES) {
      throw new Error("That file is larger than the current upload limit.");
    }
    if (!(await ensureChatMembership(args.chatId, userId))) {
      throw new Error("You are not a member of this chat.");
    }
    const usage = await getUserMediaUsage(userId);
    if (usage.bytesUsed + usage.bytesReserved + sizeBytes > usage.bytesQuota) {
      throw new Error("Media storage quota exceeded.");
    }

    const existing = args.clientUploadId
      ? await findRecord("mediaAssets", "clientUploadId", args.clientUploadId)
      : null;
    if (existing && existing.ownerUserId === userId && existing.storagePath) {
      const signed = await createSignedUpload(String(existing.storageBucket ?? MEDIA_BUCKET), String(existing.storagePath));
      return {
        ok: true,
        mediaAssetId: existing.id,
        storageId: existing.storageId ?? existing.storagePath,
        bucket: existing.storageBucket ?? MEDIA_BUCKET,
        path: existing.storagePath,
        uploadUrl: signed.signedUrl,
        uploadToken: signed.token,
        expiresAt: existing.uploadExpiresAt,
      };
    }

    const mediaAssetId = uuid();
    const storagePath = mediaStoragePath(userId, mediaAssetId, args.fileName);
    const expiresAt = nowMs() + MEDIA_UPLOAD_TTL_MS;
    const signed = await createSignedUpload(MEDIA_BUCKET, storagePath);
    const asset = await insertRecord("mediaAssets", {
      id: mediaAssetId,
      ownerUserId: userId,
      chatId: args.chatId ?? null,
      clientUploadId: args.clientUploadId ?? null,
      storageId: storagePath,
      storageBucket: MEDIA_BUCKET,
      storagePath,
      fileName: args.fileName ?? "",
      mimeType: args.mimeType ?? null,
      mediaKind: args.mediaKind ?? "file",
      purpose: args.purpose ?? "other",
      sizeBytes,
      bytesReserved: sizeBytes,
      uploadStatus: "pending",
      processingStatus: "uploading",
      uploadExpiresAt: expiresAt,
      createdAt: nowMs(),
      updatedAt: nowMs(),
    });

    return {
      ok: true,
      mediaAssetId: asset.id,
      storageId: storagePath,
      bucket: MEDIA_BUCKET,
      path: storagePath,
      uploadUrl: signed.signedUrl,
      uploadToken: signed.token,
      expiresAt,
    };
  }

  if (path === "media.generateThumbnailUploadUrl") {
    const mediaAssetId = String(args.mediaAssetId ?? "");
    const asset = await getRecord("mediaAssets", mediaAssetId);
    if (!asset || asset.ownerUserId !== userId) {
      throw new Error("Media asset was not found.");
    }
    const thumbnailPath = thumbnailStoragePath(userId, mediaAssetId);
    const signed = await createSignedUpload(THUMBNAIL_BUCKET, thumbnailPath);
    await updateRecord("mediaAssets", mediaAssetId, {
      thumbnailBucket: THUMBNAIL_BUCKET,
      thumbnailPath,
      thumbnailStorageId: thumbnailPath,
      thumbnailStatus: "pending",
      updatedAt: nowMs(),
    });
    return {
      ok: true,
      mediaAssetId,
      storageId: thumbnailPath,
      bucket: THUMBNAIL_BUCKET,
      path: thumbnailPath,
      uploadUrl: signed.signedUrl,
      uploadToken: signed.token,
    };
  }

  if (path === "media.completeUpload") {
    const mediaAssetId = String(args.mediaAssetId ?? "");
    const asset = await getRecord("mediaAssets", mediaAssetId);
    if (!asset || asset.ownerUserId !== userId) {
      throw new Error("Media asset was not found.");
    }
    const storagePath = String(asset.storagePath ?? asset.storageId ?? "");
    const storageId = String(args.storageId ?? storagePath);
    if (!storagePath || storageId !== storagePath) {
      throw new Error("Upload path does not match the prepared media asset.");
    }

    const { data: objectInfo, error: objectError } = await supabase.storage
      .from(String(asset.storageBucket ?? MEDIA_BUCKET))
      .list(storagePath.split("/").slice(0, -1).join("/"), {
        search: storagePath.split("/").pop(),
        limit: 1,
      });
    if (objectError) throw objectError;
    if (!objectInfo || objectInfo.length === 0) {
      throw new Error("Uploaded file could not be found in storage.");
    }

    const deliveryUrl = await createSignedReadUrl(String(asset.storageBucket ?? MEDIA_BUCKET), storagePath);
    const thumbnailPath = String(args.thumbnailStorageId ?? asset.thumbnailPath ?? "");
    const thumbnailUrl = thumbnailPath
      ? await createSignedReadUrl(String(asset.thumbnailBucket ?? THUMBNAIL_BUCKET), thumbnailPath)
      : "";
    const updated = await updateRecord("mediaAssets", mediaAssetId, {
      storageId: storagePath,
      thumbnailStorageId: thumbnailPath || null,
      width: args.width ?? null,
      height: args.height ?? null,
      durationMs: args.durationMs ?? null,
      uploadStatus: "uploaded",
      processingStatus: "ready",
      scanStatus: "pending",
      thumbnailStatus: thumbnailPath ? "ready" : "not_required",
      deliveryUrl,
      cdnUrl: deliveryUrl,
      thumbnailUrl,
      bytesReserved: 0,
      completedAt: nowMs(),
      updatedAt: nowMs(),
    });
    return {
      ok: true,
      mediaAssetId,
      storageId: storagePath,
      deliveryUrl,
      cdnUrl: deliveryUrl,
      thumbnailUrl,
      asset: updated,
    };
  }

  if (path === "media.deleteAsset") {
    const mediaAssetId = String(args.mediaAssetId ?? "");
    const asset = await getRecord("mediaAssets", mediaAssetId);
    if (!asset || asset.ownerUserId !== userId) {
      throw new Error("Media asset was not found.");
    }
    const removals: Promise<unknown>[] = [];
    if (asset.storagePath) {
      removals.push(supabase.storage.from(String(asset.storageBucket ?? MEDIA_BUCKET)).remove([String(asset.storagePath)]));
    }
    if (asset.thumbnailPath) {
      removals.push(supabase.storage.from(String(asset.thumbnailBucket ?? THUMBNAIL_BUCKET)).remove([String(asset.thumbnailPath)]));
    }
    await Promise.all(removals);
    await updateRecord("mediaAssets", mediaAssetId, {
      uploadStatus: "deleted",
      processingStatus: "deleted",
      deletedAt: nowMs(),
      bytesReserved: 0,
    });
    return { ok: true, mediaAssetId };
  }

  return undefined;
}

function moderationAccessFor(user: Json) {
  const role = String(user.role ?? "user");
  return {
    role,
    canModerate: role === "admin" || role === "moderator",
    isModerator: role === "admin" || role === "moderator",
    moderationStatus: String(user.moderationStatus ?? "clear"),
    restrictedUntil: user.restrictedUntil ?? null,
  };
}

function serializeModerationReport(report: Json, users: Json[]) {
  const reporter = users.find((candidate) => candidate.id === report.reporterId) ?? null;
  const reportedUser = users.find((candidate) => candidate.id === report.reportedUserId) ?? null;
  return {
    id: report.id,
    reporterId: report.reporterId ?? "",
    reportedUserId: report.reportedUserId ?? null,
    chatId: report.chatId ?? null,
    messageId: report.messageId ?? null,
    storyId: report.storyId ?? null,
    category: report.category ?? "other",
    details: report.details ?? "",
    status: report.status ?? "open",
    priorityScore: Number(report.priorityScore ?? 0),
    spamScore: Number(report.spamScore ?? 0),
    blockEvasionScore: Number(report.blockEvasionScore ?? 0),
    evidenceSummary: report.evidenceSummary ?? "",
    reviewerNote: report.reviewerNote ?? "",
    createdAt: Number(report.createdAt ?? nowMs()),
    updatedAt: Number(report.updatedAt ?? report.createdAt ?? nowMs()),
    reporter: reporter ? publicUser(reporter) : null,
    reportedUser: reportedUser ? publicUser(reportedUser) : null,
  };
}

function serializeEvidenceMessage(message: Json | null | undefined, users: Json[]) {
  if (!message) return null;
  const sender = users.find((candidate) => candidate.id === message.senderId) ?? null;
  return {
    id: message.id,
    senderId: message.senderId ?? "",
    content: message.content ?? "",
    messageType: message.messageType ?? "text",
    attachmentUrl: message.attachmentUrl ?? "",
    createdAt: Number(message.createdAt ?? nowMs()),
    sender: sender ? publicUser(sender) : null,
  };
}

function serializeModerationAppeal(appeal: Json, users: Json[]) {
  const user = users.find((candidate) => candidate.id === appeal.userId) ?? null;
  return {
    id: appeal.id,
    userId: appeal.userId ?? "",
    reportId: appeal.reportId ?? null,
    targetType: appeal.targetType ?? "account_restriction",
    reason: appeal.reason ?? "",
    status: appeal.status ?? "open",
    reviewerId: appeal.reviewerId ?? null,
    reviewerNote: appeal.reviewerNote ?? "",
    resolvedAt: appeal.resolvedAt ?? null,
    createdAt: Number(appeal.createdAt ?? nowMs()),
    updatedAt: Number(appeal.updatedAt ?? appeal.createdAt ?? nowMs()),
    user: user ? publicUser(user) : null,
  };
}

function serializeAuditLog(log: Json) {
  return {
    id: log.id,
    actorUserId: log.actorUserId ?? null,
    targetUserId: log.targetUserId ?? null,
    reportId: log.reportId ?? null,
    appealId: log.appealId ?? null,
    messageId: log.messageId ?? null,
    action: log.action ?? "",
    metadata: log.metadata ?? "",
    createdAt: Number(log.createdAt ?? nowMs()),
  };
}

function scoreSeverity(score: number) {
  if (score >= 85) return "critical";
  if (score >= 65) return "high";
  if (score >= 35) return "medium";
  return "low";
}

function reportScores(category: string, details: string, previousReports: number, blockCount: number) {
  const riskCategories = new Set(["hate", "sexual", "violence", "self_harm", "illegal", "privacy", "impersonation"]);
  const spamTerms = ["free", "promo", "click", "link", "http", "crypto", "airdrop", "telegram", "whatsapp"];
  const lower = details.toLowerCase();
  const spamScore = Math.min(100, spamTerms.reduce((score, term) => score + (lower.includes(term) ? 12 : 0), 0) + (category === "spam" ? 35 : 0));
  const blockEvasionScore = Math.min(100, blockCount * 25 + previousReports * 8);
  const categoryScore = riskCategories.has(category) ? 45 : category === "spam" ? 30 : 15;
  const priorityScore = Math.min(100, Math.round(categoryScore + spamScore * 0.35 + blockEvasionScore * 0.25 + Math.min(previousReports, 5) * 4));
  return { priorityScore, spamScore, blockEvasionScore };
}

async function requireModeratorUser(args: Json, adminOnly = false) {
  const user = await userFromSession(args.sessionToken);
  if (!user) throw new Error("Sign in is required.");
  const freshUser = await getRecord("users", String(user.id));
  if (adminOnly ? !isAdmin(freshUser) : !isModerator(freshUser)) {
    throw new Error(adminOnly ? "Admin access is required." : "Moderator access is required.");
  }
  return freshUser ?? user;
}

async function handleModeration(path: string, args: Json) {
  if (!path.startsWith("moderation.") && !path.startsWith("reports.")) return undefined;
  const user = await userFromSession(args.sessionToken);
  if (!user) return path.includes("list") ? [] : null;
  const userId = String(user.id);

  if (path === "moderation.getMyAccess") return moderationAccessFor(user);

  if (path === "moderation.createAppeal") {
    const targetType = String(args.targetType ?? "account_restriction");
    const reportId = args.reportId ? String(args.reportId) : null;
    if (reportId) {
      const report = await getRecord("reports", reportId);
      if (!report || (report.reportedUserId && report.reportedUserId !== userId && report.reporterId !== userId)) {
        throw new Error("Report was not found.");
      }
    }
    const now = nowMs();
    const appeal = await insertRecord("moderationAppeals", {
      userId,
      reportId,
      targetType,
      reason: String(args.reason ?? "").slice(0, 4000),
      status: "open",
      reviewerId: null,
      reviewerNote: "",
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    await insertRecord("moderationSignals", {
      subjectUserId: userId,
      reporterId: userId,
      reportId,
      signalType: "appeal",
      severity: "low",
      score: 10,
      reasons: ["User submitted an appeal."],
      status: "open",
      createdAt: now,
      updatedAt: now,
    });
    return { ok: true, appealId: appeal.id, appeal: serializeModerationAppeal(appeal, [user]) };
  }

  if (path === "moderation.listMyAppeals") {
    const users = await listRecords("users");
    return (await listRecords("moderationAppeals"))
      .filter((appeal) => appeal.userId === userId)
      .sort((a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0))
      .map((appeal) => serializeModerationAppeal(appeal, users));
  }

  if (path === "reports.create") {
    let reportedUserId = args.reportedUserId ? String(args.reportedUserId) : null;
    let chatId = args.chatId ? String(args.chatId) : null;
  const messageId = args.messageId ? String(args.messageId) : null;
    const storyId = args.storyId ? String(args.storyId) : null;
    if (messageId) {
      const message = await requireMessageChatMember(userId, messageId);
      chatId = String(message.chatId ?? "");
      reportedUserId = reportedUserId ?? String(message.senderId ?? "");
    } else if (chatId) {
      await requireChatMember(userId, chatId);
    } else if (storyId) {
      const story = await requireStoryAccess(userId, storyId);
      reportedUserId = reportedUserId ?? String(story.authorId ?? "");
    }
    if (reportedUserId && !(await getRecord("users", reportedUserId))) throw new Error("Reported user was not found.");
    const category = String(args.category ?? "other");
    const details = String(args.details ?? "").slice(0, 4000);
    const previousReports = (await listRecords("reports")).filter((report) => report.reportedUserId === reportedUserId).length;
    const blockCount = (await listRecords("blocks")).filter((block) => block.blockedUserId === reportedUserId).length;
    const scores = reportScores(category, details, previousReports, blockCount);
    const now = nowMs();
    const report = await insertRecord("reports", {
      reporterId: userId,
      reportedUserId,
      chatId,
      messageId,
      storyId,
      category,
      details,
      status: "open",
      ...scores,
      evidenceSummary: details || `${category} report`,
      createdAt: now,
      updatedAt: now,
    });
    await insertRecord("moderationSignals", {
      subjectUserId: reportedUserId ?? userId,
      reporterId: userId,
      reportId: report.id,
      chatId,
      messageId,
      signalType: scores.spamScore >= 50 ? "spam_score" : previousReports > 0 ? "repeat_report" : "manual_review",
      severity: scoreSeverity(scores.priorityScore),
      score: scores.priorityScore,
      reasons: [`${category} report`, `${previousReports} previous reports`, `${blockCount} blocks against target`],
      status: "open",
      createdAt: now,
      updatedAt: now,
    });
    await insertRecord("auditLogs", {
      actorUserId: userId,
      targetUserId: reportedUserId,
      reportId: report.id,
      messageId,
      action: "reports.create",
      metadata: JSON.stringify({ category, hasMessage: Boolean(messageId), hasStory: Boolean(storyId) }),
      createdAt: now,
    });
    const users = await listRecords("users");
    return { ok: true, reportId: report.id, report: serializeModerationReport(report, users) };
  }

  const moderator = await requireModeratorUser(args);

  if (path === "moderation.listReportQueue") {
    const status = String(args.status ?? "open");
    const limit = Math.max(1, Math.min(200, Number(args.limit ?? 60)));
    const users = await listRecords("users");
    return (await listRecords("reports"))
      .filter((report) => status === "all" || report.status === status)
      .sort((a, b) => Number(b.priorityScore ?? 0) - Number(a.priorityScore ?? 0) || Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0))
      .slice(0, limit)
      .map((report) => serializeModerationReport(report, users));
  }

  if (path === "moderation.getReportEvidence") {
    const reportId = String(args.reportId ?? "");
    const report = await getRecord("reports", reportId);
    if (!report) throw new Error("Report was not found.");
    const users = await listRecords("users");
    const chats = await listRecords("chats");
    const messages = await listRecords("messages");
    const story = report.storyId ? await getRecord("stories", String(report.storyId)) : null;
    const message = report.messageId ? messages.find((candidate) => candidate.id === report.messageId) : null;
    const surroundingMessages = message
      ? messages
          .filter((candidate) => candidate.chatId === message.chatId && Math.abs(Number(candidate.createdAt ?? 0) - Number(message.createdAt ?? 0)) <= 1000 * 60 * 30)
          .sort((a, b) => Number(a.createdAt ?? 0) - Number(b.createdAt ?? 0))
          .slice(0, 20)
      : [];
    const targetId = String(report.reportedUserId ?? "");
    return {
      report: serializeModerationReport(report, users),
      chat: report.chatId
        ? (() => {
            const chat = chats.find((candidate) => candidate.id === report.chatId);
            return chat ? { id: chat.id, name: chat.name ?? "", isGroup: chat.type === "group", lastMessageAt: chat.lastMessageAt ?? null } : null;
          })()
        : null,
      message: serializeEvidenceMessage(message, users),
      surroundingMessages: surroundingMessages.map((candidate) => serializeEvidenceMessage(candidate, users)).filter(Boolean),
      story: story ? { id: story.id, mediaUrl: story.mediaUrl ?? "", mediaType: story.mediaType ?? "image", caption: story.caption ?? "", createdAt: story.createdAt ?? nowMs() } : null,
      signals: (await listRecords("moderationSignals")).filter((signal) => signal.reportId === reportId || signal.subjectUserId === targetId),
      previousReports: (await listRecords("reports"))
        .filter((candidate) => candidate.id !== reportId && candidate.reportedUserId === report.reportedUserId)
        .map((candidate) => serializeModerationReport(candidate, users)),
      blocksAgainstTarget: (await listRecords("blocks"))
        .filter((block) => block.blockedUserId === report.reportedUserId)
        .map((block) => ({
          id: block.id,
          blocker: publicUser(users.find((candidate) => candidate.id === block.blockerId) ?? { id: block.blockerId }),
          reason: block.reason ?? "",
          createdAt: block.createdAt ?? nowMs(),
        })),
      appeals: (await listRecords("moderationAppeals"))
        .filter((appeal) => appeal.reportId === reportId || appeal.userId === report.reportedUserId)
        .map((appeal) => serializeModerationAppeal(appeal, users)),
      auditLogs: (await listRecords("auditLogs")).filter((log) => log.reportId === reportId).map(serializeAuditLog),
    };
  }

  if (path === "moderation.listAppeals") {
    const status = String(args.status ?? "open");
    const users = await listRecords("users");
    return (await listRecords("moderationAppeals"))
      .filter((appeal) => status === "all" || appeal.status === status)
      .sort((a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0))
      .map((appeal) => serializeModerationAppeal(appeal, users));
  }

  if (path === "moderation.listAuditLogs") {
    const reportId = args.reportId ? String(args.reportId) : null;
    const limit = Math.max(1, Math.min(200, Number(args.limit ?? 80)));
    return (await listRecords("auditLogs"))
      .filter((log) => !reportId || log.reportId === reportId)
      .sort((a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0))
      .slice(0, limit)
      .map(serializeAuditLog);
  }

  if (path === "moderation.reviewReport") {
    const reportId = String(args.reportId ?? "");
    const report = await getRecord("reports", reportId);
    if (!report) throw new Error("Report was not found.");
    const decision = String(args.decision ?? "reviewing");
    const status = decision === "dismiss" ? "dismissed" : decision === "action" ? "actioned" : "reviewing";
    const now = nowMs();
    const updated = await updateRecord("reports", reportId, {
      status,
      reviewerId: moderator.id,
      reviewerNote: String(args.note ?? ""),
      resolvedAt: status === "reviewing" ? null : now,
      updatedAt: now,
    });
    if (decision === "action" && report.reportedUserId) {
      const moderationStatus = String(args.targetModerationStatus ?? "limited");
      await updateRecord("users", String(report.reportedUserId), {
        moderationStatus,
        restrictedUntil: moderationStatus === "clear" ? null : now + Math.max(1, Number(args.restrictForHours ?? 24)) * 60 * 60 * 1000,
        moderationNote: String(args.note ?? ""),
      });
    }
    await insertRecord("auditLogs", {
      actorUserId: moderator.id,
      targetUserId: report.reportedUserId ?? null,
      reportId,
      messageId: report.messageId ?? null,
      action: `moderation.reviewReport.${status}`,
      metadata: JSON.stringify({ decision, note: args.note ?? "", targetModerationStatus: args.targetModerationStatus ?? null }),
      createdAt: now,
    });
    return { ok: true, report: serializeModerationReport(updated ?? report, await listRecords("users")) };
  }

  if (path === "moderation.reviewAppeal") {
    const appealId = String(args.appealId ?? "");
    const appeal = await getRecord("moderationAppeals", appealId);
    if (!appeal) throw new Error("Appeal was not found.");
    const decision = String(args.decision ?? "reviewing");
    const status = decision === "approve" ? "approved" : decision === "reject" ? "rejected" : "reviewing";
    const now = nowMs();
    const updated = await updateRecord("moderationAppeals", appealId, {
      status,
      reviewerId: moderator.id,
      reviewerNote: String(args.note ?? ""),
      resolvedAt: status === "reviewing" ? null : now,
      updatedAt: now,
    });
    if (status === "approved" && args.clearRestriction) {
      await updateRecord("users", String(appeal.userId), {
        moderationStatus: "clear",
        restrictedUntil: null,
        moderationNote: String(args.note ?? ""),
      });
    }
    await insertRecord("auditLogs", {
      actorUserId: moderator.id,
      targetUserId: appeal.userId,
      reportId: appeal.reportId ?? null,
      appealId,
      action: `moderation.reviewAppeal.${status}`,
      metadata: JSON.stringify({ decision, note: args.note ?? "", clearRestriction: Boolean(args.clearRestriction) }),
      createdAt: now,
    });
    return { ok: true, appeal: serializeModerationAppeal(updated ?? appeal, await listRecords("users")) };
  }

  return undefined;
}

function serializeSecurityEvent(event: Json) {
  return {
    id: event.id,
    actorUserId: event.actorUserId ?? null,
    subjectUserId: event.subjectUserId ?? null,
    eventType: event.eventType ?? "security_event",
    severity: event.severity ?? "info",
    ipHash: event.ipHash ?? null,
    userAgentHash: event.userAgentHash ?? null,
    botScore: typeof event.botScore === "number" ? event.botScore : event.botScore ? Number(event.botScore) : null,
    metadata: event.metadata ?? "",
    createdAt: Number(event.createdAt ?? nowMs()),
  };
}

function serializeBotDetection(event: Json) {
  return {
    id: event.id,
    userId: event.subjectUserId ?? event.actorUserId ?? null,
    emailHash: event.emailHash ?? null,
    sessionTokenHash: event.sessionTokenHash ?? null,
    score: Number(event.botScore ?? 0),
    reasons: Array.isArray(event.reasons) ? event.reasons : [],
    action: event.action ?? "log",
    createdAt: Number(event.createdAt ?? nowMs()),
  };
}

async function recordRateLimitSignal(scope: string, subject: string, limit = 120, windowMs = 60000) {
  const now = nowMs();
  const existing = (await listRecords("rateLimitBuckets")).find((bucket) => bucket.scope === scope && bucket.subject === subject);
  if (!existing || Number(existing.windowStartedAt ?? 0) + Number(existing.windowMs ?? windowMs) < now) {
    return await insertRecord("rateLimitBuckets", {
      scope,
      subject,
      count: 1,
      limit,
      windowStartedAt: now,
      windowMs,
      blockedUntil: null,
      createdAt: now,
      updatedAt: now,
    });
  }
  const count = Number(existing.count ?? 0) + 1;
  return await updateRecord("rateLimitBuckets", String(existing.id), {
    count,
    blockedUntil: count > Number(existing.limit ?? limit) ? now + windowMs : existing.blockedUntil ?? null,
    updatedAt: now,
  });
}

async function handleSecurity(path: string, args: Json) {
  if (!path.startsWith("security.")) return undefined;
  const user = await userFromSession(args.sessionToken);
  if (!user) return path.includes("list") ? [] : null;
  const userId = String(user.id);

  if (path === "security.reportClientEvent") {
    const clientContext = (args.clientContext ?? {}) as Json;
    const botScore = typeof args.botScore === "number"
      ? args.botScore
      : Number((clientContext as Json).botScore ?? 0) || null;
    const eventType = String(args.eventType ?? "client_security_event");
    const severity = String(args.severity ?? (botScore && botScore >= 80 ? "high" : "info"));
    const action = String(args.action ?? (botScore && botScore >= 85 ? "block" : botScore && botScore >= 60 ? "challenge" : "log"));
    const event = await insertRecord("securityEvents", {
      actorUserId: userId,
      subjectUserId: args.subjectUserId ?? userId,
      eventType,
      severity,
      ipHash: args.ipHash ?? null,
      userAgentHash: args.userAgentHash ?? (clientContext as Json).userAgentHash ?? null,
      botScore,
      action,
      reasons: Array.isArray(args.reasons) ? args.reasons : [String(args.message ?? eventType)].filter(Boolean),
      sessionTokenHash: args.sessionTokenHash ?? null,
      emailHash: args.emailHash ?? null,
      metadata: JSON.stringify({ message: args.message ?? "", url: args.url ?? "", release: args.release ?? "", clientContext }),
      createdAt: nowMs(),
    });
    await recordRateLimitSignal("client_security_event", String(args.subjectUserId ?? userId), 240, 60 * 60 * 1000);
    return { ok: true, eventId: event.id };
  }

  await requireModeratorUser(args, true);

  if (path === "security.getOverview") {
    const since = nowMs() - 24 * 60 * 60 * 1000;
    const events = (await listRecords("securityEvents")).filter((event) => Number(event.createdAt ?? 0) >= since);
    const buckets = await listRecords("rateLimitBuckets");
    const drills = await listRecords("securityDrills");
    const criticalCount = events.filter((event) => event.severity === "critical").length;
    const highCount = events.filter((event) => event.severity === "high").length;
    const botDetections = events.filter((event) => Number(event.botScore ?? 0) > 0);
    const botBlocks = botDetections.filter((event) => event.action === "block").length;
    const failedDrills = drills.filter((drill) => drill.status === "failed").length;
    const hotRateLimitBuckets = buckets.filter((bucket) => Number(bucket.blockedUntil ?? 0) > nowMs() || Number(bucket.count ?? 0) >= Number(bucket.limit ?? 1)).length;
    return {
      riskScore: Math.min(100, criticalCount * 20 + highCount * 10 + botBlocks * 8 + failedDrills * 10 + hotRateLimitBuckets * 5),
      criticalCount,
      highCount,
      recentEvents: events.length,
      botDetections: botDetections.length,
      botBlocks,
      failedDrills,
      hotRateLimitBuckets,
    };
  }

  if (path === "security.listAuditLogs") {
    const limit = Math.max(1, Math.min(200, Number(args.limit ?? 80)));
    return (await listRecords("securityEvents"))
      .sort((a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0))
      .slice(0, limit)
      .map(serializeSecurityEvent);
  }

  if (path === "security.listBotDetections") {
    return (await listRecords("securityEvents"))
      .filter((event) => Number(event.botScore ?? 0) > 0 || String(event.eventType ?? "").includes("bot"))
      .sort((a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0))
      .slice(0, 100)
      .map(serializeBotDetection);
  }

  if (path === "security.listRateLimitBuckets") {
    const scope = args.scope ? String(args.scope) : null;
    return (await listRecords("rateLimitBuckets"))
      .filter((bucket) => !scope || bucket.scope === scope)
      .sort((a, b) => Number(b.updatedAt ?? 0) - Number(a.updatedAt ?? 0))
      .slice(0, 100);
  }

  if (path === "security.listDrills") {
    const status = String(args.status ?? "scheduled");
    return (await listRecords("securityDrills"))
      .filter((drill) => status === "all" || drill.status === status)
      .sort((a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0));
  }

  if (path === "security.recordDrill") {
    const now = nowMs();
    const drill = await insertRecord("securityDrills", {
      drillType: args.drillType ?? "secret_rotation",
      status: args.status ?? "scheduled",
      title: String(args.title ?? "").slice(0, 240),
      scope: String(args.scope ?? "").slice(0, 240),
      summary: String(args.summary ?? "").slice(0, 4000),
      evidenceUrl: String(args.evidenceUrl ?? ""),
      dueAt: args.dueAt ?? null,
      completedAt: args.completedAt ?? null,
      createdBy: userId,
      createdAt: now,
      updatedAt: now,
    });
    await insertRecord("securityEvents", {
      actorUserId: userId,
      subjectUserId: userId,
      eventType: "security_drill_recorded",
      severity: drill.status === "failed" ? "high" : "info",
      action: "log",
      reasons: [`${drill.drillType} ${drill.status}`],
      metadata: JSON.stringify({ drillId: drill.id, title: drill.title }),
      createdAt: now,
    });
    return { ok: true, drill };
  }

  return undefined;
}

async function handleSimpleCollections(path: string, args: Json) {
  const user = await userFromSession(args.sessionToken);
  if (!user) return defaultFor(path);
  const userId = String(user.id);

  if (path === "settings.get") {
    return (await findRecord("settings", "userId", userId)) ?? {};
  }
  if (path === "settings.update") {
    const existing = await findRecord("settings", "userId", userId);
    const patch = args.patch && typeof args.patch === "object" ? args.patch as Json : {};
    const settingsPatch = Object.fromEntries(
      Object.entries(patch).filter(([key]) => [
        "notificationsEnabled",
        "soundsEnabled",
        "vibrationEnabled",
        "quietHoursEnabled",
        "readReceiptsEnabled",
        "lastSeenEnabled",
        "autoTranslateEnabled",
        "encryptionEnabled",
      ].includes(key))
    );
    return existing
      ? await updateRecord("settings", String(existing.id), settingsPatch)
      : await insertRecord("settings", { ...settingsPatch, userId });
  }
  if (path === "friends.list") {
    const users = await listRecords("users");
    const friendRows = (await listRecords("friends")).filter(
      (friend) => friend.requesterId === userId || friend.addresseeId === userId
    );
    const serializeFriendUser = (id: unknown) => publicUser(users.find((candidate) => candidate.id === id) ?? { id });
    return {
      friends: friendRows
        .filter((friend) => friend.status === "accepted")
        .map((friend) => ({
          id: friend.id,
          user: serializeFriendUser(friend.requesterId === userId ? friend.addresseeId : friend.requesterId),
          createdAt: friend.respondedAt ?? friend.createdAt ?? nowMs(),
        })),
      incomingRequests: friendRows
        .filter((friend) => friend.status === "pending" && friend.addresseeId === userId)
        .map((friend) => ({
          id: friend.id,
          status: friend.status,
          createdAt: friend.requestedAt ?? friend.createdAt ?? nowMs(),
          sender: serializeFriendUser(friend.requesterId),
          receiver: serializeFriendUser(friend.addresseeId),
        })),
      outgoingRequests: friendRows
        .filter((friend) => friend.status === "pending" && friend.requesterId === userId)
        .map((friend) => ({
          id: friend.id,
          status: friend.status,
          createdAt: friend.requestedAt ?? friend.createdAt ?? nowMs(),
          sender: serializeFriendUser(friend.requesterId),
          receiver: serializeFriendUser(friend.addresseeId),
        })),
    };
  }
  if (path === "stories.list") {
    const users = await listRecords("users");
    const friends = await listRecords("friends");
    const views = await listRecords("storyViews");
    return (await listRecords("stories"))
      .filter((story) => canViewStory(userId, story, friends))
      .map((story) => ({
        id: story.id,
        mediaUrl: story.mediaUrl ?? "",
        mediaType: story.mediaType ?? "image",
        caption: story.caption ?? "",
        layout: story.layout ?? null,
        audienceMode: story.audienceMode ?? "contacts",
        audienceCount: Array.isArray(story.audienceUserIds) ? story.audienceUserIds.length : 0,
        createdAt: story.createdAt ?? nowMs(),
        expiresAt: story.expiresAt,
        hasViewed: views.some((view) => view.storyId === story.id && view.viewerId === userId),
        reactions: story.reactions ?? {},
        author: publicUser(users.find((candidate) => candidate.id === story.authorId) ?? { id: story.authorId }),
      }));
  }
  if (path === "blocks.list") {
    const users = await listRecords("users");
    return (await listRecords("blocks"))
      .filter((block) => block.blockerId === userId)
      .map((block) => ({
        id: block.id,
        blockedUserId: block.blockedUserId,
        reason: block.reason ?? "",
        createdAt: block.createdAt ?? nowMs(),
        user: publicUser(users.find((candidate) => candidate.id === block.blockedUserId) ?? { id: block.blockedUserId }),
      }));
  }
  if (path === "media.getUsage") {
    const assets = (await listRecords("mediaAssets")).filter((asset) => asset.ownerUserId === userId && !asset.deletedAt);
    const usedBytes = assets.reduce((total, asset) => total + Number(asset.sizeBytes ?? 0), 0);
    const quotaBytes = 1024 * 1024 * 1024;
    return {
      usedBytes,
      bytesUsed: usedBytes,
      bytesReserved: 0,
      quotaBytes,
      bytesQuota: quotaBytes,
      bytesAvailable: Math.max(0, quotaBytes - usedBytes),
      assetCount: assets.length,
      updatedAt: nowMs(),
    };
  }
  if (path === "moderation.getMyAccess") return { role: user.role ?? "user", canModerate: user.role === "admin" || user.role === "moderator" };
  if (path === "chatPreferences.update") {
    const chatId = String(args.chatId ?? "");
    await requireChatMember(userId, chatId);
    const patch = args.patch && typeof args.patch === "object" ? args.patch as Json : {};
    const allowedKeys = [
      "themeId",
      "backgroundImageStorageId",
      "notificationTone",
      "ringtoneTone",
      "isArchived",
      "isLocked",
      "isPinned",
    ];
    const preferencePatch = Object.fromEntries(
      Object.entries(patch).filter(([key]) => allowedKeys.includes(key))
    );
    const existing = (await listRecords("chatPreferences"))
      .find((preference) => preference.chatId === chatId && preference.userId === userId);
    const preference = existing
      ? await updateRecord("chatPreferences", String(existing.id), preferencePatch)
      : await insertRecord("chatPreferences", { chatId, userId, ...preferencePatch });
    return { ok: true, chatId, preferences: preference };
  }
  if (path === "keySecurity.listMyDeviceKeys") {
    const devices = (await listRecords("deviceKeys"))
      .filter((device) => device.userId === userId)
      .sort((a, b) => Number(b.lastSeenAt ?? 0) - Number(a.lastSeenAt ?? 0))
      .map((device) => ({
        id: device.id,
        deviceId: device.deviceId,
        deviceName: device.deviceName ?? "Unknown device",
        publicKeyFingerprint: device.publicKeyFingerprint ?? "",
        trustedAt: device.trustedAt ?? null,
        verifiedAt: device.verifiedAt ?? null,
        revokedAt: device.revokedAt ?? null,
        lastSeenAt: device.lastSeenAt ?? nowMs(),
        createdAt: device.createdAt ?? nowMs(),
        updatedAt: device.updatedAt ?? device.createdAt ?? nowMs(),
      }));
    const events = (await listRecords("keyChangeEvents"))
      .filter((event) => event.userId === userId)
      .sort((a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0))
      .slice(0, 100)
      .map((event) => ({
        id: event.id,
        deviceId: event.deviceId,
        deviceName: event.deviceName ?? "Unknown device",
        previousPublicKeyFingerprint: event.previousPublicKeyFingerprint ?? "",
        nextPublicKeyFingerprint: event.nextPublicKeyFingerprint ?? "",
        createdAt: event.createdAt ?? nowMs(),
      }));
    return { devices, events };
  }
  if (path === "keySecurity.listContactVerifications") {
    const users = await listRecords("users");
    return (await listRecords("contactKeyVerifications"))
      .filter((verification) => verification.userId === userId)
      .map((verification) => ({
        id: verification.id,
        targetUserId: verification.targetUserId,
        targetPublicKeyFingerprint: verification.targetPublicKeyFingerprint ?? "",
        securityCode: verification.securityCode ?? "",
        verificationMechanism: verification.verificationMechanism ?? "manual_security_code_compare",
        securityCodeVersion: verification.securityCodeVersion ?? "pairwise_fingerprint_sha256_v1",
        verifiedDeviceId: verification.verifiedDeviceId ?? null,
        verifiedAt: verification.verifiedAt ?? nowMs(),
        updatedAt: verification.updatedAt ?? verification.verifiedAt ?? nowMs(),
        target: publicUser(users.find((candidate) => candidate.id === verification.targetUserId) ?? { id: verification.targetUserId }),
      }));
  }
  if (path === "productParity.listStarredMessages") {
    const memberships = (await listRecords("chatMembers")).filter((member) => member.userId === userId);
    const memberChatIds = new Set(memberships.map((member) => String(member.chatId)));
    const messages = await listRecords("messages");
    const users = await listRecords("users");
    const chats = await listRecords("chats");
    return (await listRecords("starredMessages"))
      .filter((starred) => starred.userId === userId && memberChatIds.has(String(starred.chatId)))
      .sort((a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0))
      .slice(0, Math.min(100, Math.max(1, Number(args.limit ?? 40))))
      .map((starred) => {
        const message = messages.find((candidate) => candidate.id === starred.messageId);
        const sender = users.find((candidate) => candidate.id === message?.senderId);
        const chat = chats.find((candidate) => candidate.id === starred.chatId);
        return {
          id: starred.id,
          messageId: starred.messageId,
          chatId: starred.chatId,
          content: message?.content ?? "",
          messageType: message?.messageType ?? "text",
          createdAt: message?.createdAt ?? starred.createdAt ?? nowMs(),
          starredAt: starred.createdAt ?? nowMs(),
          senderName: sender?.displayName ?? sender?.username ?? "ConvoSphere user",
          chatTitle: chat?.name ?? "Direct chat",
        };
      });
  }
  if (path === "productParity.searchMessages") {
    const chatId = String(args.chatId ?? "");
    await requireChatMember(userId, chatId);
    const query = String(args.query ?? "").trim().toLowerCase();
    if (!query) return [];
    const users = await listRecords("users");
    return (await listRecords("messages"))
      .filter((message) => message.chatId === chatId && String(message.content ?? "").toLowerCase().includes(query))
      .sort((a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0))
      .slice(0, Math.min(50, Math.max(1, Number(args.limit ?? 12))))
      .map((message) => ({
        id: message.id,
        chatId: message.chatId,
        content: message.content ?? "",
        messageType: message.messageType ?? "text",
        createdAt: message.createdAt ?? nowMs(),
        senderName: users.find((candidate) => candidate.id === message.senderId)?.displayName ?? "ConvoSphere user",
      }));
  }
  if (path === "productParity.listHub") return { communities: [], channels: [], broadcastLists: [] };
  if (path.startsWith("media.") && path !== "media.getUsage") throw new Error("Unsupported media operation.");
  if (path.startsWith("security.") || path.startsWith("moderation.") || path.startsWith("reports.")) {
    throw new Error(`Unsupported operation: ${path}`);
  }
  if (path.startsWith("friends.") || path.startsWith("blocks.") || path.startsWith("stories.") || path.startsWith("productParity.") || path.startsWith("chatPreferences.") || path.startsWith("keySecurity.")) {
    return await genericWrite(path, args, userId);
  }
  return undefined;
}

async function genericWrite(path: string, args: Json, userId?: string) {
  if (!userId) throw new Error("Sign in is required.");
  if (path === "chats.reactToMessage") {
    const messageId = String(args.messageId ?? "");
    const emoji = String(args.emoji ?? "");
    if (!messageId || !emoji) return { ok: false };
    await requireMessageChatMember(userId, messageId);
    const existing = (await listRecords("reactions")).find(
      (reaction) => reaction.messageId === messageId && reaction.userId === userId && reaction.emoji === emoji
    );
    if (existing) return { ok: true, reactionId: existing.id, deduped: true };
    const reaction = await insertRecord("reactions", { messageId, userId, emoji, createdAt: nowMs() });
    return { ok: true, reactionId: reaction.id };
  }
  if (path === "chats.editMessage") {
    const message = await requireMessageChatMember(userId, String(args.messageId ?? ""));
    if (message.senderId !== userId) throw new Error("Only the sender can edit this message.");
    const updated = await updateRecord("messages", String(message.id), {
      content: args.content ?? args.body ?? args.text ?? message.content ?? "",
      editedAt: nowMs(),
      editCount: Number(message.editCount ?? 0) + 1,
    });
    return { ok: true, messageId: message.id, message: updated };
  }
  if (path === "chats.voteOnPoll") {
    const message = await requireMessageChatMember(userId, String(args.messageId ?? ""));
    if (message.messageType !== "poll") throw new Error("That message is not a poll.");
    return await insertRecord("functionEvents", { path, args: { ...args, chatId: message.chatId }, userId });
  }
  if (path === "chats.startGame" || path === "chats.makeGameMove") {
    await requireChatMember(userId, String(args.chatId ?? ""));
    return await insertRecord("functionEvents", { path, args, userId });
  }
  if (path === "reports.create") {
    if (args.messageId) {
      const message = await requireMessageChatMember(userId, String(args.messageId));
      args.chatId = message.chatId;
    } else if (args.chatId) {
      await requireChatMember(userId, String(args.chatId));
    } else if (args.storyId) {
      await requireStoryAccess(userId, String(args.storyId));
    }
    const report = await insertRecord("reports", {
      reporterId: userId ?? null,
      reportedUserId: args.reportedUserId ?? null,
      chatId: args.chatId ?? null,
      messageId: args.messageId ?? null,
      storyId: args.storyId ?? null,
      category: args.category ?? "other",
      details: args.details ?? "",
      status: "open",
      priorityScore: 0,
      spamScore: 0,
      blockEvasionScore: 0,
      evidenceSummary: args.details ?? "",
      createdAt: nowMs(),
      updatedAt: nowMs(),
    });
    await insertRecord("auditLogs", {
      actorUserId: userId ?? null,
      targetUserId: args.reportedUserId ?? null,
      reportId: report.id,
      messageId: args.messageId ?? null,
      action: "reports.create",
      metadata: JSON.stringify(args),
      createdAt: nowMs(),
    });
    return { ok: true, reportId: report.id, report };
  }
  if (path.startsWith("security.")) {
    if (path !== "security.reportClientEvent") {
      const user = await getRecord("users", userId);
      if (!isAdmin(user)) throw new Error("Admin access is required.");
    }
    const event = await insertRecord("securityEvents", {
      actorUserId: userId ?? null,
      subjectUserId: args.subjectUserId ?? args.userId ?? userId ?? null,
      eventType: args.eventType ?? path,
      severity: args.severity ?? "info",
      ipHash: args.ipHash ?? null,
      userAgentHash: args.userAgentHash ?? null,
      botScore: typeof args.botScore === "number" ? args.botScore : null,
      action: args.action ?? "log",
      reasons: Array.isArray(args.reasons) ? args.reasons : [],
      sessionTokenHash: args.sessionTokenHash ?? null,
      emailHash: args.emailHash ?? null,
      metadata: JSON.stringify(args),
      createdAt: nowMs(),
    });
    return { ok: true, eventId: event.id };
  }
  if (path.startsWith("moderation.")) {
    const user = await getRecord("users", userId);
    if (!isModerator(user)) throw new Error("Moderator access is required.");
    const auditLog = await insertRecord("auditLogs", {
      actorUserId: userId ?? null,
      targetUserId: args.targetUserId ?? args.reportedUserId ?? null,
      reportId: args.reportId ?? null,
      appealId: args.appealId ?? null,
      messageId: args.messageId ?? null,
      action: path,
      metadata: JSON.stringify(args),
      createdAt: nowMs(),
    });
    return { ok: true, auditLogId: auditLog.id };
  }
  if (path.startsWith("media.")) {
    throw new Error("Unsupported media operation.");
  }
  if (path.startsWith("friends.")) {
    const targetUserId = String(args.targetUserId ?? args.friendId ?? args.userId ?? "");
    const requestId = String(args.requestId ?? args.friendshipId ?? args.id ?? "");
    const friends = await listRecords("friends");

    if (path === "friends.sendRequest") {
      const target = await getRecord("users", targetUserId);
      if (!target || target.deletedAt || targetUserId === userId) throw new Error("That user could not be found.");
      const blocked = (await listRecords("blocks")).some(
        (block) =>
          (block.blockerId === userId && block.blockedUserId === targetUserId) ||
          (block.blockerId === targetUserId && block.blockedUserId === userId)
      );
      if (blocked) throw new Error("You cannot send a request to this person.");
      const existing = friends.find(
        (friend) =>
          (friend.requesterId === userId && friend.addresseeId === targetUserId) ||
          (friend.requesterId === targetUserId && friend.addresseeId === userId)
      );
      if (existing?.status === "accepted") return { ok: true, friendshipId: existing.id, status: "accepted", deduped: true };
      if (existing?.status === "pending") return { ok: true, friendshipId: existing.id, status: "pending", deduped: true };
      const request = existing
        ? await updateRecord("friends", String(existing.id), {
            requesterId: userId,
            addresseeId: targetUserId,
            status: "pending",
            requestedAt: nowMs(),
            respondedAt: null,
          })
        : await insertRecord("friends", {
            requesterId: userId,
            addresseeId: targetUserId,
            status: "pending",
            requestedAt: nowMs(),
          });
      return { ok: true, friendshipId: request?.id, status: "pending" };
    }

    const friend = requestId
      ? await getRecord("friends", requestId)
      : friends.find(
          (candidate) =>
            candidate.status === "accepted" &&
            ((candidate.requesterId === userId && candidate.addresseeId === targetUserId) ||
              (candidate.requesterId === targetUserId && candidate.addresseeId === userId))
        );
    if (!friend || (friend.requesterId !== userId && friend.addresseeId !== userId)) {
      throw new Error("Friend request was not found.");
    }

    if (path === "friends.acceptRequest") {
      if (friend.addresseeId !== userId || friend.status !== "pending") {
        throw new Error("This friend request cannot be accepted.");
      }
      const updated = await updateRecord("friends", String(friend.id), {
        status: "accepted",
        respondedAt: nowMs(),
      });
      return { ok: true, friendshipId: friend.id, status: "accepted" };
    }
    if (path === "friends.rejectRequest") {
      if (friend.addresseeId !== userId || friend.status !== "pending") {
        throw new Error("This friend request cannot be rejected.");
      }
      const updated = await updateRecord("friends", String(friend.id), {
        status: "rejected",
        respondedAt: nowMs(),
      });
      return { ok: true, friendshipId: friend.id, status: "rejected" };
    }
    if (path === "friends.removeFriend") {
      if (friend.status !== "accepted") throw new Error("This friendship is not active.");
      const updated = await updateRecord("friends", String(friend.id), {
        status: "rejected",
        respondedAt: nowMs(),
      });
      return { ok: true, friendshipId: friend.id, status: "rejected" };
    }
    throw new Error(`Unsupported friend operation: ${path}`);
  }
  if (path.startsWith("blocks.")) {
    const blockedUserId = String(args.blockedUserId ?? args.userId ?? "");
    if (!blockedUserId || blockedUserId === userId) throw new Error("Blocked user is required.");
    const blockedUser = await getRecord("users", blockedUserId);
    if (!blockedUser || blockedUser.deletedAt) throw new Error("That user could not be found.");
    if (path === "blocks.blockUser") {
      const existing = (await listRecords("blocks"))
        .find((block) => block.blockerId === userId && block.blockedUserId === blockedUserId);
      const block = existing
        ? await updateRecord("blocks", String(existing.id), { reason: args.reason ?? existing.reason ?? "" })
        : await insertRecord("blocks", { blockerId: userId, blockedUserId, reason: args.reason ?? "" });
      const friendship = (await listRecords("friends")).find(
        (friend) =>
          friend.status === "accepted" &&
          ((friend.requesterId === userId && friend.addresseeId === blockedUserId) ||
            (friend.requesterId === blockedUserId && friend.addresseeId === userId))
      );
      if (friendship) await updateRecord("friends", String(friendship.id), { status: "rejected", respondedAt: nowMs() });
      return { ok: true, blockedUserId, blockId: block?.id };
    }
    if (path === "blocks.unblockUser") {
      const existing = (await listRecords("blocks"))
        .find((block) => block.blockerId === userId && block.blockedUserId === blockedUserId);
      if (!existing) return { ok: true, blockedUserId, deduped: true };
      return { ...(await deleteRecord("blocks", String(existing.id))), blockedUserId };
    }
    throw new Error(`Unsupported block operation: ${path}`);
  }
  if (path.startsWith("stories.")) {
    if (path === "stories.create") {
      const mediaAssetId = args.mediaAssetId ? String(args.mediaAssetId) : null;
      if (mediaAssetId) {
        const asset = await getRecord("mediaAssets", mediaAssetId);
        if (!asset || asset.ownerUserId !== userId) throw new Error("You do not have access to that media asset.");
      }
      const mediaUrl = String(args.mediaUrl ?? "").trim();
      if (!mediaUrl && !mediaAssetId) throw new Error("Story media is required.");
      const audienceMode = ["contacts", "selected", "excluded"].includes(String(args.audienceMode))
        ? String(args.audienceMode)
        : "contacts";
      const audienceUserIds = Array.isArray(args.audienceUserIds)
        ? [...new Set(args.audienceUserIds.map(String).filter(Boolean))]
        : [];
      const story = await insertRecord("stories", {
        authorId: userId,
        mediaAssetId,
        mediaUrl,
        mediaType: args.mediaType === "video" ? "video" : "image",
        caption: String(args.caption ?? "").slice(0, 4000),
        layout: args.layout ?? null,
        audienceMode,
        audienceUserIds,
        reactions: {},
        expiresAt: Number(args.expiresAt ?? nowMs() + 24 * 60 * 60 * 1000),
        createdAt: nowMs(),
        updatedAt: nowMs(),
      });
      return { ok: true, storyId: story.id, story };
    }

    const storyId = String(args.storyId ?? args.id ?? "");
    if (!storyId) throw new Error("Story id is required.");
    const rawStory = await getRecord("stories", storyId);
    if (!rawStory) throw new Error("Story was not found.");
    if (["stories.remove", "stories.delete", "stories.update"].includes(path) && rawStory.authorId !== userId) {
      throw new Error("Only the author can change this story.");
    }
    if (path === "stories.remove" || path === "stories.delete") {
      const updated = await updateRecord("stories", storyId, { deletedAt: nowMs() });
      return { ok: true, storyId, story: updated };
    }
    if (path === "stories.update") {
      const patch = args.patch && typeof args.patch === "object" ? args.patch as Json : {};
      const allowed = ["caption", "layout", "audienceMode", "audienceUserIds"];
      const storyPatch = Object.fromEntries(Object.entries(patch).filter(([key]) => allowed.includes(key)));
      const updated = await updateRecord("stories", storyId, storyPatch);
      return { ok: true, storyId, story: updated };
    }
    const story = await requireStoryAccess(userId, storyId);
    if (path === "stories.view") {
      const existingView = (await listRecords("storyViews"))
        .find((view) => view.storyId === storyId && view.viewerId === userId);
      const viewedAt = nowMs();
      if (existingView) await updateRecord("storyViews", String(existingView.id), { viewedAt });
      else await insertRecord("storyViews", { storyId, viewerId: userId, viewedAt, createdAt: viewedAt, updatedAt: viewedAt });
      return { ok: true, storyId, viewedAt };
    }
    if (path === "stories.react") {
      const emoji = String(args.emoji ?? "").trim();
      if (!emoji) throw new Error("Reaction emoji is required.");
      const reactions = { ...((story.reactions ?? {}) as Json) };
      reactions[emoji] = Number(reactions[emoji] ?? 0) + 1;
      await updateRecord("stories", storyId, { reactions });
      return { ok: true, storyId, emoji, reactions };
    }
    throw new Error(`Unsupported story operation: ${path}`);
  }
  if (path === "keySecurity.verifyCurrentDevice") {
    const deviceId = String(args.deviceId ?? "");
    if (!deviceId) throw new Error("Device id is required.");
    const device = (await listRecords("deviceKeys"))
      .find((candidate) => candidate.userId === userId && candidate.deviceId === deviceId);
    if (!device) throw new Error("Device key was not found.");
    const now = nowMs();
    const updated = await updateRecord("deviceKeys", String(device.id), {
      trustedAt: device.trustedAt ?? now,
      verifiedAt: now,
      revokedAt: null,
      lastSeenAt: now,
    });
    return { ok: true, device: updated };
  }
  if (path === "keySecurity.revokeDeviceKey") {
    const deviceId = String(args.deviceId ?? "");
    const device = (await listRecords("deviceKeys"))
      .find((candidate) => candidate.userId === userId && candidate.deviceId === deviceId);
    if (!device) throw new Error("Device key was not found.");
    const updated = await updateRecord("deviceKeys", String(device.id), { revokedAt: nowMs() });
    return { ok: true, device: updated };
  }
  if (path === "keySecurity.verifyContactKey") {
    const targetUserId = String(args.targetUserId ?? "");
    const target = await getRecord("users", targetUserId);
    if (!target || target.deletedAt || targetUserId === userId) throw new Error("Contact was not found.");
    const targetFingerprint = String(args.targetPublicKeyFingerprint ?? "");
    if (!targetFingerprint || targetFingerprint !== String(target.publicKeyFingerprint ?? "")) {
      throw new Error("The contact key has changed. Refresh and compare the new security code.");
    }
    const securityCode = String(args.securityCode ?? "").trim();
    if (!securityCode) throw new Error("Security code is required.");
    const existing = (await listRecords("contactKeyVerifications"))
      .find((verification) => verification.userId === userId && verification.targetUserId === targetUserId);
    const verificationPatch = {
      targetPublicKeyFingerprint: targetFingerprint,
      securityCode,
      verificationMechanism: args.verificationMechanism ?? "manual_security_code_compare",
      securityCodeVersion: args.securityCodeVersion ?? "pairwise_fingerprint_sha256_v1",
      verifiedDeviceId: args.verifiedDeviceId ?? null,
      verifiedAt: nowMs(),
    };
    const verification = existing
      ? await updateRecord("contactKeyVerifications", String(existing.id), verificationPatch)
      : await insertRecord("contactKeyVerifications", { userId, targetUserId, ...verificationPatch });
    return { ok: true, verification };
  }
  if (path === "productParity.toggleStarMessage") {
    const message = await requireMessageChatMember(userId, String(args.messageId ?? ""));
    const chatId = String(args.chatId ?? message.chatId ?? "");
    if (chatId !== String(message.chatId)) throw new Error("Message does not belong to this chat.");
    const existing = (await listRecords("starredMessages"))
      .find((starred) => starred.userId === userId && starred.messageId === message.id);
    if (existing) {
      await deleteRecord("starredMessages", String(existing.id));
      return { ok: true, starred: false, messageId: message.id };
    }
    const starred = await insertRecord("starredMessages", {
      userId,
      messageId: message.id,
      chatId,
      createdAt: nowMs(),
      updatedAt: nowMs(),
    });
    return { ok: true, starred: true, messageId: message.id, starredMessageId: starred.id };
  }
  throw new Error(`Unsupported operation: ${path}`);
}

function defaultFor(path: string) {
  if (path.endsWith(".list") || path.includes("list")) return [];
  if (path === "calls.getActiveCall" || path === "calls.getIncomingCall") return null;
  if (path === "calls.listHistory" || path === "calls.listSignals" || path === "calls.listCanvasStrokeSegments") return [];
  if (path.startsWith("ai.")) return "";
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: getCorsHeaders(req) });
  }
  if (!supabaseUrl || !serviceRoleKey) {
    return fail(req, "Supabase function is missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.", 500);
  }

  try {
    const body = await req.json();
    const path = String(body.path ?? "");
    const args = (body.args ?? {}) as Json;
    const authUser = await getSupabaseAuthUser(req);

    const result =
      (await handleAuth(path, args, authUser)) ??
      (await handleUsers(path, args)) ??
      (await handleChats(path, args)) ??
      (await handleQrLogin(path, args, authUser)) ??
      (await handleTurn(path, args)) ??
      (await handleCalls(path, args)) ??
      (await handleMedia(path, args)) ??
      (await handleModeration(path, args)) ??
      (await handleSecurity(path, args)) ??
      (await handleSimpleCollections(path, args)) ??
      defaultFor(path);

    return ok(req, result);
  } catch (error) {
    return fail(req, error instanceof Error ? error.message : "Request failed.", 500);
  }
});
