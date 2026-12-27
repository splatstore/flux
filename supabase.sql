-- Shared storage for the video feed. Paste everything into Supabase > SQL Editor, then Run.
-- There are no accounts, so visitors never touch the tables: they can only call the functions below.
-- Safe to run again.

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  username text not null check (char_length(username) between 1 and 24),
  caption text not null default '' check (char_length(caption) <= 150),
  link text not null default '' check (link = '' or (link ~ '^https?://' and char_length(link) <= 2000)),
  path text not null unique check (path ~ '^[0-9a-f-]{36}\.(mp4|webm|mov)$'),
  dur real not null check (dur > 0 and dur <= 30.5),
  ar real not null check (ar between 0.2 and 5),
  key_hash text not null,
  created_at timestamptz not null default now()
);
-- Title and image of the link, looked up once when publishing.
alter table public.videos add column if not exists link_title text not null default '' check (char_length(link_title) <= 140);
alter table public.videos add column if not exists link_image text not null default '' check (link_image = '' or (link_image ~ '^https://' and char_length(link_image) <= 2000));
create table if not exists public.comments (
  id bigint generated always as identity primary key,
  video_id uuid not null references public.videos (id) on delete cascade,
  username text not null check (char_length(username) between 1 and 24),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
-- Profile photos: small square JPEGs, optional.
alter table public.videos add column if not exists avatar text not null default '' check (avatar = '' or (avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' and char_length(avatar) <= 16000));
alter table public.comments add column if not exists avatar text not null default '' check (avatar = '' or (avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' and char_length(avatar) <= 16000));
create index if not exists comments_video on public.comments (video_id, id);
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  video_id uuid not null references public.videos (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 100),
  created_at timestamptz not null default now()
);

alter table public.videos enable row level security;
alter table public.comments enable row level security;
alter table public.reports enable row level security;
revoke all on public.videos, public.comments, public.reports from anon, authenticated;

create or replace function public.feed() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(v), '[]'::json) from (
    select id, username, avatar, caption, link, link_title, link_image, path, dur, ar,
      (select count(*) from public.comments c where c.video_id = videos.id and c.body <> '') as comments
    from public.videos order by created_at desc limit 100
  ) v
$$;

-- Earlier versions of this file.
drop function if exists public.publish_video(text, text, text, text, real, real, text);
drop function if exists public.publish_video(text, text, text, text, text, text, real, real, text);
create or replace function public.publish_video(p_username text, p_caption text, p_link text, p_link_title text, p_link_image text, p_path text, p_dur real, p_ar real, p_key text, p_avatar text)
returns uuid language sql security definer set search_path = '' as $$
  insert into public.videos (username, caption, link, link_title, link_image, path, dur, ar, key_hash, avatar)
  values (p_username, p_caption, p_link, p_link_title, p_link_image, p_path, p_dur, p_ar, encode(sha256(convert_to(p_key, 'UTF8')), 'hex'), p_avatar)
  returning id
$$;

create or replace function public.delete_video(p_id uuid, p_key text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.videos where id = p_id and key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
  return found;
end
$$;

create or replace function public.comments_of(p_video uuid) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('id', c.id, 'u', c.username, 'p', c.avatar, 't', c.body) order by c.id), '[]'::json)
  from (select * from public.comments where video_id = p_video and body <> '' order by id desc limit 200) c
$$;

-- Earlier versions of this file.
drop function if exists public.add_comment(uuid, text, text);
drop function if exists public.add_comment(uuid, text, text, text);
create or replace function public.add_comment(p_video uuid, p_username text, p_body text, p_avatar text) returns bigint
language sql security definer set search_path = '' as $$
  insert into public.comments (video_id, username, body, avatar) values (p_video, p_username, p_body, p_avatar) returning id
$$;

create or replace function public.report_video(p_video uuid, p_reason text) returns void
language sql security definer set search_path = '' as $$
  insert into public.reports (video_id, reason) values (p_video, p_reason)
$$;

create or replace function public.video_in_use(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.videos where path = p_path)
$$;

grant execute on function
  public.feed(), public.publish_video(text, text, text, text, text, text, real, real, text, text), public.delete_video(uuid, text),
  public.comments_of(uuid), public.add_comment(uuid, text, text, text), public.report_video(uuid, text), public.video_in_use(text)
to anon;

-- Video files: 50 MB at most (the free plan's limit), video formats only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', true, 52428800, array['video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "feed: upload" on storage.objects;
create policy "feed: upload" on storage.objects for insert to anon
with check (bucket_id = 'videos' and name ~ '^[0-9a-f-]{36}\.(mp4|webm|mov)$');
-- Files can only be listed or removed once no published video uses them.
drop policy if exists "feed: see unused" on storage.objects;
create policy "feed: see unused" on storage.objects for select to anon
using (bucket_id = 'videos' and not public.video_in_use(name));
drop policy if exists "feed: remove unused" on storage.objects;
create policy "feed: remove unused" on storage.objects for delete to anon
using (bucket_id = 'videos' and not public.video_in_use(name));
