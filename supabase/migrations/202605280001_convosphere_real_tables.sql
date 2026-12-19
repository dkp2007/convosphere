create extension if not exists pgcrypto;

create table if not exists public.convosphere_users (
  id uuid primary key default gen_random_uuid(),
  email text not null default '',
  username text not null default '',
  display_name text not null default '',
  external_auth_provider text,
  external_auth_subject text,
  google_connected boolean not null default false,
  youtube_access_token text,
  youtube_refresh_token text,
  youtube_connected_at bigint,
  bio text not null default '',
  avatar_url text not null default '',
  avatar_storage_id text,
  virtual_number text not null default '',
  status_message text not null default '',
  accent_color text not null default '#22d3ee',
  theme text not null default 'dark',
  language text not null default 'en',
  role text not null default 'user',
  moderation_status text not null default 'clear',
  restricted_until bigint,
  moderation_note text not null default '',
  public_key text not null default '',
  public_key_fingerprint text not null default '',
  public_key_device_id text not null default '',
  public_key_updated_at bigint,
  last_seen_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  is_online boolean not null default true,
  deleted_at bigint,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists convosphere_users_external_subject_idx
  on public.convosphere_users (external_auth_provider, external_auth_subject)
  where external_auth_subject is not null;

create index if not exists convosphere_users_email_idx on public.convosphere_users (lower(email));
create index if not exists convosphere_users_username_idx on public.convosphere_users (lower(username));

create table if not exists public.convosphere_chats (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'direct',
  direct_key text,
  name text not null default '',
  description text not null default '',
  avatar_url text not null default '',
  created_by uuid,
  last_message_id uuid,
  last_message_preview text not null default '',
  last_message_at bigint,
  theme_id text not null default 'default',
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists convosphere_chats_direct_key_idx
  on public.convosphere_chats (direct_key)
  where direct_key is not null;

create index if not exists convosphere_chats_updated_idx on public.convosphere_chats (updated_at_ms desc);

create table if not exists public.convosphere_chat_members (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.convosphere_chats(id) on delete cascade,
  user_id uuid not null,
  role text not null default 'member',
  joined_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  last_read_at bigint not null default 0,
  typing_until bigint not null default 0,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(chat_id, user_id)
);

create index if not exists convosphere_chat_members_user_idx on public.convosphere_chat_members (user_id);
create index if not exists convosphere_chat_members_chat_idx on public.convosphere_chat_members (chat_id);

create table if not exists public.convosphere_media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid,
  chat_id uuid references public.convosphere_chats(id) on delete set null,
  client_upload_id text,
  storage_id text,
  thumbnail_storage_id text,
  file_name text not null default '',
  mime_type text,
  media_kind text not null default 'file',
  purpose text not null default 'other',
  size_bytes bigint not null default 0,
  width integer,
  height integer,
  duration_ms bigint,
  upload_status text not null default 'pending',
  scan_status text,
  transcode_status text,
  thumbnail_status text,
  processing_status text,
  processing_details text,
  delivery_url text,
  cdn_url text,
  thumbnail_url text,
  deleted_at bigint,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists convosphere_media_assets_client_upload_idx
  on public.convosphere_media_assets (owner_user_id, client_upload_id)
  where client_upload_id is not null;
create index if not exists convosphere_media_assets_owner_idx on public.convosphere_media_assets (owner_user_id);

create table if not exists public.convosphere_messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.convosphere_chats(id) on delete cascade,
  sender_id uuid not null,
  client_send_id text,
  media_asset_id uuid references public.convosphere_media_assets(id) on delete set null,
  content text not null default '',
  message_type text not null default 'text',
  game_payload jsonb,
  attachment_storage_id text,
  attachment_url text not null default '',
  thumbnail_url text,
  attachment_mime_type text,
  attachment_deleted_at bigint,
  file_name text not null default '',
  file_size bigint not null default 0,
  audio_transcription text,
  audio_waveform jsonb,
  screen_effect text,
  reply_to_message_id uuid,
  edited_at bigint,
  edit_count integer not null default 0,
  forwarded_from_message_id uuid,
  expires_at bigint,
  shared_contact_user_id uuid,
  poll_options jsonb not null default '[]'::jsonb,
  status text not null default 'sent',
  delivered_at bigint,
  read_at bigint,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists convosphere_messages_client_send_idx
  on public.convosphere_messages (sender_id, client_send_id)
  where client_send_id is not null;
create index if not exists convosphere_messages_chat_created_idx on public.convosphere_messages (chat_id, created_at_ms desc);
create index if not exists convosphere_messages_sender_idx on public.convosphere_messages (sender_id);

create table if not exists public.convosphere_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.convosphere_messages(id) on delete cascade,
  user_id uuid not null,
  emoji text not null,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(message_id, user_id, emoji)
);

create table if not exists public.convosphere_friends (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null,
  addressee_id uuid not null,
  status text not null default 'pending',
  requested_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  responded_at bigint,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(requester_id, addressee_id)
);

create index if not exists convosphere_friends_requester_idx on public.convosphere_friends (requester_id);
create index if not exists convosphere_friends_addressee_idx on public.convosphere_friends (addressee_id);

create table if not exists public.convosphere_blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null,
  blocked_user_id uuid not null,
  reason text not null default '',
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(blocker_id, blocked_user_id)
);

create table if not exists public.convosphere_stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null,
  media_asset_id uuid references public.convosphere_media_assets(id) on delete set null,
  media_url text not null default '',
  media_type text not null default 'image',
  caption text not null default '',
  layout jsonb,
  audience_mode text not null default 'contacts',
  audience_user_ids uuid[] not null default '{}',
  reactions jsonb not null default '{}'::jsonb,
  expires_at bigint not null,
  deleted_at bigint,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists convosphere_stories_author_idx on public.convosphere_stories (author_id);
create index if not exists convosphere_stories_expires_idx on public.convosphere_stories (expires_at);

create table if not exists public.convosphere_story_views (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.convosphere_stories(id) on delete cascade,
  viewer_id uuid not null,
  viewed_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(story_id, viewer_id)
);

create table if not exists public.convosphere_calls (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.convosphere_chats(id) on delete cascade,
  started_by uuid not null,
  mode text not null default 'voice',
  status text not null default 'ringing',
  connection_mode text not null default 'mesh',
  sfu_room_id text,
  sfu_join_url text,
  sfu_provider text,
  max_participants integer not null default 2,
  accepted_at bigint,
  ended_reason text,
  last_quality text not null default 'unknown',
  last_quality_at bigint,
  started_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  ended_at bigint,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists convosphere_calls_chat_status_idx on public.convosphere_calls (chat_id, status);

create table if not exists public.convosphere_call_participants (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null references public.convosphere_calls(id) on delete cascade,
  user_id uuid not null,
  status text not null default 'ringing',
  joined_at bigint,
  last_seen_at bigint,
  quality text not null default 'unknown',
  rtt_ms numeric,
  packet_loss numeric,
  audio_enabled boolean,
  video_enabled boolean,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(call_id, user_id)
);

create table if not exists public.convosphere_call_signals (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null references public.convosphere_calls(id) on delete cascade,
  chat_id uuid not null references public.convosphere_chats(id) on delete cascade,
  sender_id uuid not null,
  target_user_id uuid not null,
  signal_type text not null,
  payload text not null,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists convosphere_call_signals_target_idx
  on public.convosphere_call_signals (call_id, target_user_id, created_at_ms desc);

create table if not exists public.convosphere_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid,
  reported_user_id uuid,
  chat_id uuid references public.convosphere_chats(id) on delete set null,
  message_id uuid references public.convosphere_messages(id) on delete set null,
  story_id uuid references public.convosphere_stories(id) on delete set null,
  category text not null default 'other',
  details text not null default '',
  status text not null default 'open',
  priority_score integer not null default 0,
  spam_score integer not null default 0,
  block_evasion_score integer not null default 0,
  evidence_summary text not null default '',
  reviewer_id uuid,
  reviewer_note text not null default '',
  resolved_at bigint,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists convosphere_reports_status_idx on public.convosphere_reports (status, priority_score desc);

create table if not exists public.convosphere_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  target_user_id uuid,
  report_id uuid references public.convosphere_reports(id) on delete set null,
  appeal_id uuid,
  message_id uuid references public.convosphere_messages(id) on delete set null,
  action text not null,
  metadata_text text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists convosphere_audit_logs_created_idx on public.convosphere_audit_logs (created_at_ms desc);

create table if not exists public.convosphere_security_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  subject_user_id uuid,
  event_type text not null,
  severity text not null default 'info',
  ip_hash text,
  user_agent_hash text,
  bot_score integer,
  action text not null default 'log',
  reasons text[] not null default '{}',
  session_token_hash text,
  email_hash text,
  metadata_text text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists convosphere_security_events_type_idx
  on public.convosphere_security_events (event_type, created_at_ms desc);

create table if not exists public.convosphere_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  settings jsonb not null default '{}'::jsonb,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id)
);

create table if not exists public.convosphere_qr_login_requests (
  id uuid primary key default gen_random_uuid(),
  secret text not null,
  status text not null default 'pending',
  requester_device_id text not null default '',
  requester_device_name text not null default '',
  requester_user_agent text not null default '',
  requester_platform text not null default '',
  requester_origin text not null default '',
  approved_user_id uuid,
  approver_device_id text not null default '',
  approver_device_name text not null default '',
  expires_at bigint not null,
  approved_at bigint,
  claimed_at bigint,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.convosphere_function_events (
  id uuid primary key default gen_random_uuid(),
  path text not null,
  args jsonb not null default '{}'::jsonb,
  user_id uuid,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.convosphere_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'convosphere_users',
    'convosphere_chats',
    'convosphere_chat_members',
    'convosphere_media_assets',
    'convosphere_messages',
    'convosphere_reactions',
    'convosphere_friends',
    'convosphere_blocks',
    'convosphere_stories',
    'convosphere_story_views',
    'convosphere_calls',
    'convosphere_call_participants',
    'convosphere_call_signals',
    'convosphere_reports',
    'convosphere_audit_logs',
    'convosphere_security_events',
    'convosphere_settings',
    'convosphere_qr_login_requests',
    'convosphere_function_events'
  ]
  loop
    execute format('drop trigger if exists %I on public.%I', table_name || '_touch_updated_at', table_name);
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.convosphere_touch_updated_at()',
      table_name || '_touch_updated_at',
      table_name
    );
    execute format('alter table public.%I enable row level security', table_name);
    execute format('drop policy if exists %I on public.%I', 'ConvoSphere service role ' || table_name, table_name);
    execute format(
      'create policy %I on public.%I for all using (auth.role() = ''service_role'') with check (auth.role() = ''service_role'')',
      'ConvoSphere service role ' || table_name,
      table_name
    );
  end loop;
end $$;

insert into public.convosphere_users (
  id, email, username, display_name, external_auth_provider, external_auth_subject,
  google_connected, youtube_access_token, youtube_refresh_token, youtube_connected_at,
  bio, avatar_url, avatar_storage_id, virtual_number, status_message, accent_color,
  theme, language, role, moderation_status, restricted_until, moderation_note,
  public_key, public_key_fingerprint, public_key_device_id, public_key_updated_at,
  last_seen_at, is_online, deleted_at, created_at_ms, updated_at_ms, metadata
)
select
  id,
  coalesce(data->>'email', ''),
  coalesce(data->>'username', ''),
  coalesce(data->>'displayName', data->>'username', ''),
  data->>'externalAuthProvider',
  data->>'externalAuthSubject',
  coalesce(nullif(data->>'googleConnected', '')::boolean, false),
  data->>'youtubeAccessToken',
  data->>'youtubeRefreshToken',
  nullif(data->>'youtubeConnectedAt', '')::bigint,
  coalesce(data->>'bio', ''),
  coalesce(data->>'avatarUrl', ''),
  data->>'avatarStorageId',
  coalesce(data->>'virtualNumber', ''),
  coalesce(data->>'statusMessage', ''),
  coalesce(data->>'accentColor', '#22d3ee'),
  coalesce(data->>'theme', 'dark'),
  coalesce(data->>'language', 'en'),
  coalesce(data->>'role', 'user'),
  coalesce(data->>'moderationStatus', 'clear'),
  nullif(data->>'restrictedUntil', '')::bigint,
  coalesce(data->>'moderationNote', ''),
  coalesce(data->>'publicKey', ''),
  coalesce(data->>'publicKeyFingerprint', ''),
  coalesce(data->>'publicKeyDeviceId', ''),
  nullif(data->>'publicKeyUpdatedAt', '')::bigint,
  coalesce(nullif(data->>'lastSeenAt', '')::bigint, (extract(epoch from created_at) * 1000)::bigint),
  coalesce(nullif(data->>'isOnline', '')::boolean, true),
  nullif(data->>'deletedAt', '')::bigint,
  coalesce(nullif(data->>'createdAt', '')::bigint, (extract(epoch from created_at) * 1000)::bigint),
  coalesce(nullif(data->>'updatedAt', '')::bigint, (extract(epoch from updated_at) * 1000)::bigint),
  data
from public.convosphere_records
where table_name = 'users'
on conflict (id) do nothing;

insert into public.convosphere_chats (
  id, type, direct_key, name, description, avatar_url, created_by, last_message_id,
  last_message_preview, last_message_at, theme_id, created_at_ms, updated_at_ms, metadata
)
select
  id,
  coalesce(data->>'type', 'direct'),
  data->>'directKey',
  coalesce(data->>'name', ''),
  coalesce(data->>'description', ''),
  coalesce(data->>'avatarUrl', ''),
  nullif(data->>'createdBy', '')::uuid,
  nullif(data->>'lastMessageId', '')::uuid,
  coalesce(data->>'lastMessagePreview', ''),
  nullif(data->>'lastMessageAt', '')::bigint,
  coalesce(data->>'themeId', 'default'),
  coalesce(nullif(data->>'createdAt', '')::bigint, (extract(epoch from created_at) * 1000)::bigint),
  coalesce(nullif(data->>'updatedAt', '')::bigint, (extract(epoch from updated_at) * 1000)::bigint),
  data
from public.convosphere_records
where table_name = 'chats'
on conflict (id) do nothing;

insert into public.convosphere_chat_members (
  id, chat_id, user_id, role, joined_at, last_read_at, typing_until, created_at_ms, updated_at_ms, metadata
)
select
  id,
  (data->>'chatId')::uuid,
  (data->>'userId')::uuid,
  coalesce(data->>'role', 'member'),
  coalesce(nullif(data->>'joinedAt', '')::bigint, nullif(data->>'createdAt', '')::bigint, (extract(epoch from created_at) * 1000)::bigint),
  coalesce(nullif(data->>'lastReadAt', '')::bigint, 0),
  coalesce(nullif(data->>'typingUntil', '')::bigint, 0),
  coalesce(nullif(data->>'createdAt', '')::bigint, (extract(epoch from created_at) * 1000)::bigint),
  coalesce(nullif(data->>'updatedAt', '')::bigint, (extract(epoch from updated_at) * 1000)::bigint),
  data
from public.convosphere_records
where table_name = 'chatMembers'
  and data ? 'chatId'
  and data ? 'userId'
on conflict (chat_id, user_id) do nothing;

insert into public.convosphere_messages (
  id, chat_id, sender_id, client_send_id, media_asset_id, content, message_type, game_payload,
  attachment_storage_id, attachment_url, thumbnail_url, attachment_mime_type, attachment_deleted_at,
  file_name, file_size, audio_transcription, audio_waveform, screen_effect, reply_to_message_id,
  edited_at, edit_count, forwarded_from_message_id, expires_at, shared_contact_user_id, poll_options,
  status, delivered_at, read_at, created_at_ms, updated_at_ms, metadata
)
select
  id,
  (data->>'chatId')::uuid,
  (data->>'senderId')::uuid,
  data->>'clientSendId',
  case
    when exists (
      select 1 from public.convosphere_media_assets asset
      where asset.id = nullif(data->>'mediaAssetId', '')::uuid
    )
    then nullif(data->>'mediaAssetId', '')::uuid
    else null
  end,
  coalesce(data->>'content', ''),
  coalesce(data->>'messageType', data->>'type', 'text'),
  data->'gamePayload',
  data->>'attachmentStorageId',
  coalesce(data->>'attachmentUrl', ''),
  data->>'thumbnailUrl',
  data->>'attachmentMimeType',
  nullif(data->>'attachmentDeletedAt', '')::bigint,
  coalesce(data->>'fileName', ''),
  coalesce(nullif(data->>'fileSize', '')::bigint, 0),
  data->>'audioTranscription',
  data->'audioWaveform',
  data->>'screenEffect',
  nullif(data->>'replyToMessageId', '')::uuid,
  nullif(data->>'editedAt', '')::bigint,
  coalesce(nullif(data->>'editCount', '')::integer, 0),
  nullif(data->>'forwardedFromMessageId', '')::uuid,
  nullif(data->>'expiresAt', '')::bigint,
  nullif(data->>'sharedContactUserId', '')::uuid,
  coalesce(data->'pollOptions', '[]'::jsonb),
  coalesce(data->>'status', 'sent'),
  nullif(data->>'deliveredAt', '')::bigint,
  nullif(data->>'readAt', '')::bigint,
  coalesce(nullif(data->>'createdAt', '')::bigint, (extract(epoch from created_at) * 1000)::bigint),
  coalesce(nullif(data->>'updatedAt', '')::bigint, (extract(epoch from updated_at) * 1000)::bigint),
  data
from public.convosphere_records
where table_name = 'messages'
  and data ? 'chatId'
  and data ? 'senderId'
on conflict (id) do nothing;

insert into public.convosphere_settings (id, user_id, settings, created_at_ms, updated_at_ms)
select
  id,
  (data->>'userId')::uuid,
  data - 'id' - 'userId' - 'createdAt' - 'updatedAt',
  coalesce(nullif(data->>'createdAt', '')::bigint, (extract(epoch from created_at) * 1000)::bigint),
  coalesce(nullif(data->>'updatedAt', '')::bigint, (extract(epoch from updated_at) * 1000)::bigint)
from public.convosphere_records
where table_name = 'settings'
  and data ? 'userId'
on conflict (user_id) do nothing;

insert into public.convosphere_qr_login_requests (
  id, secret, status, requester_device_id, requester_device_name, requester_user_agent,
  requester_platform, requester_origin, approved_user_id, approver_device_id, approver_device_name,
  expires_at, approved_at, claimed_at, created_at_ms, updated_at_ms, metadata
)
select
  id,
  coalesce(data->>'secret', ''),
  coalesce(data->>'status', 'pending'),
  coalesce(data->>'requesterDeviceId', ''),
  coalesce(data->>'requesterDeviceName', ''),
  coalesce(data->>'requesterUserAgent', ''),
  coalesce(data->>'requesterPlatform', ''),
  coalesce(data->>'requesterOrigin', ''),
  nullif(data->>'approvedUserId', '')::uuid,
  coalesce(data->>'approverDeviceId', ''),
  coalesce(data->>'approverDeviceName', ''),
  coalesce(nullif(data->>'expiresAt', '')::bigint, (extract(epoch from created_at) * 1000)::bigint),
  nullif(data->>'approvedAt', '')::bigint,
  nullif(data->>'claimedAt', '')::bigint,
  coalesce(nullif(data->>'createdAt', '')::bigint, (extract(epoch from created_at) * 1000)::bigint),
  coalesce(nullif(data->>'updatedAt', '')::bigint, (extract(epoch from updated_at) * 1000)::bigint),
  data
from public.convosphere_records
where table_name = 'qrLoginRequests'
on conflict (id) do nothing;
