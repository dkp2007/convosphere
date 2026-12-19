alter table if exists public.convosphere_story_views
  add column if not exists updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint;

create table if not exists public.convosphere_chat_preferences (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.convosphere_chats(id) on delete cascade,
  user_id uuid not null,
  theme_id text not null default 'default',
  background_image_storage_id text,
  notification_tone text,
  ringtone_tone text,
  is_archived boolean not null default false,
  is_locked boolean not null default false,
  is_pinned boolean not null default false,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(chat_id, user_id)
);

create index if not exists convosphere_chat_preferences_user_idx
  on public.convosphere_chat_preferences (user_id, updated_at_ms desc);

create table if not exists public.convosphere_device_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  device_id text not null,
  device_name text not null default 'Unknown device',
  public_key text not null default '',
  public_key_fingerprint text not null default '',
  trusted_at bigint,
  verified_at bigint,
  revoked_at bigint,
  last_seen_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, device_id)
);

create index if not exists convosphere_device_keys_user_idx
  on public.convosphere_device_keys (user_id, revoked_at, last_seen_at desc);

create table if not exists public.convosphere_key_change_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  device_id text not null,
  device_name text not null default 'Unknown device',
  previous_public_key_fingerprint text not null default '',
  next_public_key_fingerprint text not null default '',
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists convosphere_key_change_events_user_idx
  on public.convosphere_key_change_events (user_id, created_at_ms desc);

create table if not exists public.convosphere_contact_key_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  target_user_id uuid not null,
  target_public_key_fingerprint text not null default '',
  security_code text not null default '',
  verification_mechanism text not null default 'manual_security_code_compare',
  security_code_version text not null default 'pairwise_fingerprint_sha256_v1',
  verified_device_id text,
  verified_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, target_user_id)
);

create index if not exists convosphere_contact_key_verifications_user_idx
  on public.convosphere_contact_key_verifications (user_id, updated_at_ms desc);

create table if not exists public.convosphere_starred_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  message_id uuid not null references public.convosphere_messages(id) on delete cascade,
  chat_id uuid not null references public.convosphere_chats(id) on delete cascade,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, message_id)
);

create index if not exists convosphere_starred_messages_user_idx
  on public.convosphere_starred_messages (user_id, created_at_ms desc);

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
    'convosphere_chat_preferences',
    'convosphere_device_keys',
    'convosphere_key_change_events',
    'convosphere_contact_key_verifications',
    'convosphere_starred_messages'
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
