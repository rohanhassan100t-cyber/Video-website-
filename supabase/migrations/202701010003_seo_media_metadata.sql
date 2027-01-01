-- Additive SEO and media metadata. Existing catalogue data is retained.
alter table public.anime add column if not exists seo_slug text;
alter table public.anime add column if not exists meta_title text;
alter table public.anime add column if not exists meta_description text;
alter table public.anime add column if not exists og_image_url text;
alter table public.anime add column if not exists canonical_url text;
alter table public.anime add column if not exists cover_alt text;

alter table public.episodes add column if not exists seo_slug text;
alter table public.episodes add column if not exists meta_title text;
alter table public.episodes add column if not exists meta_description text;
alter table public.episodes add column if not exists og_image_url text;
alter table public.episodes add column if not exists canonical_url text;
alter table public.episodes add column if not exists thumbnail_alt text;

create unique index if not exists anime_seo_slug_unique on public.anime(seo_slug) where seo_slug is not null and seo_slug <> '';
create unique index if not exists episodes_anime_seo_slug_unique on public.episodes(anime_id, seo_slug) where seo_slug is not null and seo_slug <> '';

-- Robots settings are stored additively in the existing site_settings table.
insert into public.site_settings(key,value,updated_at)
values ('seo_robots_control', '{"allow_indexing":true,"custom_rules":""}'::jsonb, now())
on conflict (key) do nothing;
