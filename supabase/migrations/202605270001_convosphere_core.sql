create extension if not exists pgcrypto;

create table if not exists public.convosphere_records (
  id uuid primary key default gen_random_uuid(),
  table_name text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists convosphere_records_table_idx
  on public.convosphere_records (table_name);

create index if not exists convosphere_records_table_data_gin
  on public.convosphere_records using gin (data);

create table if not exists public.convosphere_sessions (
  token text primary key,
  user_id uuid not null,
  auth_provider text,
  auth_provider_subject text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists convosphere_sessions_user_id_idx
  on public.convosphere_sessions (user_id);

create table if not exists public.convosphere_events (
  id bigint generated always as identity primary key,
  event_name text not null,
  paths text[] not null default '{}',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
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

drop trigger if exists convosphere_records_touch_updated_at on public.convosphere_records;
create trigger convosphere_records_touch_updated_at
before update on public.convosphere_records
for each row execute function public.convosphere_touch_updated_at();

drop trigger if exists convosphere_sessions_touch_updated_at on public.convosphere_sessions;
create trigger convosphere_sessions_touch_updated_at
before update on public.convosphere_sessions
for each row execute function public.convosphere_touch_updated_at();

alter table public.convosphere_records enable row level security;
alter table public.convosphere_sessions enable row level security;
alter table public.convosphere_events enable row level security;

drop policy if exists "ConvoSphere service role records" on public.convosphere_records;
create policy "ConvoSphere service role records"
on public.convosphere_records
for all
using (auth.role() = 'service_role')
with check (auth.role() = 'service_role');

drop policy if exists "ConvoSphere service role sessions" on public.convosphere_sessions;
create policy "ConvoSphere service role sessions"
on public.convosphere_sessions
for all
using (auth.role() = 'service_role')
with check (auth.role() = 'service_role');

drop policy if exists "ConvoSphere service role events" on public.convosphere_events;
create policy "ConvoSphere service role events"
on public.convosphere_events
for all
using (auth.role() = 'service_role')
with check (auth.role() = 'service_role');
