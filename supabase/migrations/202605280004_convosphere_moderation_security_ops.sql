create table if not exists public.convosphere_moderation_signals (
  id uuid primary key default gen_random_uuid(),
  subject_user_id uuid not null,
  reporter_id uuid,
  report_id uuid references public.convosphere_reports(id) on delete set null,
  chat_id uuid references public.convosphere_chats(id) on delete set null,
  message_id uuid references public.convosphere_messages(id) on delete set null,
  signal_type text not null default 'manual_review',
  severity text not null default 'low',
  score integer not null default 0,
  reasons text[] not null default '{}',
  status text not null default 'open',
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists convosphere_moderation_signals_subject_idx
  on public.convosphere_moderation_signals (subject_user_id, status, created_at_ms desc);
create index if not exists convosphere_moderation_signals_report_idx
  on public.convosphere_moderation_signals (report_id, created_at_ms desc);

create table if not exists public.convosphere_moderation_appeals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  report_id uuid references public.convosphere_reports(id) on delete set null,
  target_type text not null default 'account_restriction',
  reason text not null default '',
  status text not null default 'open',
  reviewer_id uuid,
  reviewer_note text not null default '',
  resolved_at bigint,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists convosphere_moderation_appeals_user_idx
  on public.convosphere_moderation_appeals (user_id, created_at_ms desc);
create index if not exists convosphere_moderation_appeals_status_idx
  on public.convosphere_moderation_appeals (status, created_at_ms desc);

create table if not exists public.convosphere_rate_limit_buckets (
  id uuid primary key default gen_random_uuid(),
  scope text not null,
  subject text not null,
  count integer not null default 0,
  limit_count integer not null default 60,
  window_started_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  window_ms bigint not null default 60000,
  blocked_until bigint,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(scope, subject)
);

create index if not exists convosphere_rate_limit_buckets_hot_idx
  on public.convosphere_rate_limit_buckets (scope, blocked_until, updated_at_ms desc);

create table if not exists public.convosphere_security_drills (
  id uuid primary key default gen_random_uuid(),
  drill_type text not null,
  status text not null default 'scheduled',
  title text not null default '',
  scope text not null default '',
  summary text not null default '',
  evidence_url text not null default '',
  due_at bigint,
  completed_at bigint,
  created_by uuid,
  created_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists convosphere_security_drills_status_idx
  on public.convosphere_security_drills (status, due_at, created_at_ms desc);

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'convosphere_moderation_signals',
    'convosphere_moderation_appeals',
    'convosphere_rate_limit_buckets',
    'convosphere_security_drills'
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
