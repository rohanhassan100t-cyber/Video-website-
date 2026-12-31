alter table public.episode_video_sources
  add column if not exists content_id text,
  add column if not exists season_number integer,
  add column if not exists episode_number integer,
  add column if not exists embed_url text,
  add column if not exists stream_url text,
  add column if not exists download_url text;

alter table public.episode_video_sources
  drop constraint if exists episode_video_sources_embed_url_check,
  drop constraint if exists episode_video_sources_stream_url_check,
  drop constraint if exists episode_video_sources_download_url_check;

alter table public.episode_video_sources
  add constraint episode_video_sources_embed_url_check
    check (embed_url is null or embed_url ~* '^https?://'),
  add constraint episode_video_sources_stream_url_check
    check (stream_url is null or stream_url ~* '^https?://'),
  add constraint episode_video_sources_download_url_check
    check (download_url is null or download_url ~* '^https?://');
