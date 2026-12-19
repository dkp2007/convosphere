create extension if not exists pgcrypto;

alter table public.convosphere_sessions
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists token_hash text;

update public.convosphere_sessions
set token_hash = encode(extensions.digest(convert_to(token, 'UTF8'), 'sha256'), 'hex')
where token_hash is null
  and token is not null;

update public.convosphere_sessions
set id = gen_random_uuid()
where id is null;

alter table public.convosphere_sessions
  alter column id set not null,
  alter column token_hash set not null;

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conrelid = 'public.convosphere_sessions'::regclass
      and contype = 'p'
      and conname = 'convosphere_sessions_pkey'
  ) then
    alter table public.convosphere_sessions drop constraint convosphere_sessions_pkey;
  end if;
end $$;

alter table public.convosphere_sessions
  add constraint convosphere_sessions_pkey primary key (id);

create unique index if not exists convosphere_sessions_token_hash_key
  on public.convosphere_sessions (token_hash);

alter table public.convosphere_sessions
  drop column if exists token;

create unique index if not exists convosphere_records_direct_chat_key
  on public.convosphere_records ((data->>'directKey'))
  where table_name = 'chats'
    and data->>'type' = 'direct'
    and data ? 'directKey';

create unique index if not exists convosphere_records_message_client_send_key
  on public.convosphere_records ((data->>'senderId'), (data->>'clientSendId'))
  where table_name = 'messages'
    and coalesce(data->>'clientSendId', '') <> '';

create index if not exists convosphere_records_users_email_idx
  on public.convosphere_records (lower(data->>'email'))
  where table_name = 'users';

create index if not exists convosphere_records_users_external_subject_idx
  on public.convosphere_records ((data->>'externalAuthSubject'))
  where table_name = 'users';

create index if not exists convosphere_records_chat_members_user_idx
  on public.convosphere_records ((data->>'userId'))
  where table_name = 'chatMembers';

create index if not exists convosphere_records_chat_members_chat_idx
  on public.convosphere_records ((data->>'chatId'))
  where table_name = 'chatMembers';

create index if not exists convosphere_records_messages_chat_created_idx
  on public.convosphere_records ((data->>'chatId'), ((data->>'createdAt')::bigint))
  where table_name = 'messages'
    and data ? 'chatId'
    and data ? 'createdAt'
    and data->>'createdAt' ~ '^[0-9]+$';

create index if not exists convosphere_records_messages_sender_client_idx
  on public.convosphere_records ((data->>'senderId'), (data->>'clientSendId'))
  where table_name = 'messages';

create index if not exists convosphere_records_qr_status_idx
  on public.convosphere_records ((data->>'status'), ((data->>'expiresAt')::bigint))
  where table_name = 'qrLoginRequests'
    and data ? 'expiresAt'
    and data->>'expiresAt' ~ '^[0-9]+$';
