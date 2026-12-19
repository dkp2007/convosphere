insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'convosphere-media',
    'convosphere-media',
    false,
    104857600,
    array[
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'video/mp4',
      'video/webm',
      'audio/mpeg',
      'audio/mp4',
      'audio/ogg',
      'audio/webm',
      'application/pdf',
      'text/plain',
      'application/octet-stream'
    ]
  ),
  (
    'convosphere-thumbnails',
    'convosphere-thumbnails',
    false,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

alter table public.convosphere_media_assets
  add column if not exists storage_bucket text not null default 'convosphere-media',
  add column if not exists storage_path text,
  add column if not exists thumbnail_bucket text not null default 'convosphere-thumbnails',
  add column if not exists thumbnail_path text,
  add column if not exists upload_expires_at bigint,
  add column if not exists bytes_reserved bigint not null default 0,
  add column if not exists completed_at bigint;

create index if not exists convosphere_media_assets_status_expiry_idx
  on public.convosphere_media_assets (upload_status, upload_expires_at);

create index if not exists convosphere_media_assets_storage_path_idx
  on public.convosphere_media_assets (storage_bucket, storage_path);

drop policy if exists "ConvoSphere media signed uploads" on storage.objects;
create policy "ConvoSphere media signed uploads"
on storage.objects
for insert
with check (
  bucket_id in ('convosphere-media', 'convosphere-thumbnails')
  and auth.role() = 'authenticated'
);

drop policy if exists "ConvoSphere media owner reads" on storage.objects;

create or replace function public.convosphere_cleanup_expired_media_uploads()
returns integer
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  deleted_count integer := 0;
begin
  with expired_assets as (
    select id, storage_bucket, storage_path, thumbnail_bucket, thumbnail_path
    from public.convosphere_media_assets
    where upload_status in ('pending', 'uploading')
      and upload_expires_at is not null
      and upload_expires_at < (extract(epoch from now()) * 1000)::bigint
    limit 200
  ),
  deleted_objects as (
    delete from storage.objects object
    using expired_assets asset
    where (
      object.bucket_id = asset.storage_bucket
      and object.name = asset.storage_path
    ) or (
      object.bucket_id = asset.thumbnail_bucket
      and object.name = asset.thumbnail_path
    )
    returning object.id
  ),
  updated_assets as (
    update public.convosphere_media_assets asset
    set
      upload_status = 'expired',
      processing_status = 'deleted',
      processing_details = 'Upload expired before completion.',
      bytes_reserved = 0,
      deleted_at = (extract(epoch from now()) * 1000)::bigint,
      updated_at_ms = (extract(epoch from now()) * 1000)::bigint
    from expired_assets expired
    where asset.id = expired.id
    returning asset.id
  )
  select count(*) into deleted_count from updated_assets;

  return deleted_count;
end;
$$;
