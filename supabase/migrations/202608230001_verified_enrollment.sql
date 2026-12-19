-- Verified enrollment for ConvoSphere numbers.
-- A number is issued only after an authenticated user has accepted both policies
-- and Supabase confirms their email and phone number.

alter table public.convosphere_users
  add column if not exists phone text not null default '',
  add column if not exists phone_verified boolean not null default false,
  add column if not exists phone_verified_at bigint,
  add column if not exists terms_accepted_at bigint,
  add column if not exists privacy_accepted_at bigint,
  add column if not exists enrollment_completed_at bigint;

alter table public.convosphere_users
  drop constraint if exists convosphere_users_phone_e164_check;
alter table public.convosphere_users
  add constraint convosphere_users_phone_e164_check
  check (phone = '' or phone ~ '^\+[1-9][0-9]{7,14}$');

alter table public.convosphere_users
  drop constraint if exists convosphere_users_verified_phone_check;
alter table public.convosphere_users
  add constraint convosphere_users_verified_phone_check
  check (not phone_verified or phone <> '');

create unique index if not exists convosphere_users_phone_idx
  on public.convosphere_users (phone)
  where phone <> '';

create unique index if not exists convosphere_users_virtual_number_idx
  on public.convosphere_users (virtual_number)
  where virtual_number <> '';

create index if not exists convosphere_users_verified_enrollment_idx
  on public.convosphere_users (enrollment_completed_at)
  where enrollment_completed_at is not null;
