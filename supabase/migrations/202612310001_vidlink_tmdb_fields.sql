-- Add the TMDB identifiers needed by VidLink's TV and movie URL formats.
-- Existing anime rows remain compatible; TMDB IDs are optional.
alter table public.anime
  add column if not exists tmdb_id bigint,
  add column if not exists season_number integer not null default 1;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'anime_tmdb_id_positive') then
    alter table public.anime add constraint anime_tmdb_id_positive check (tmdb_id is null or tmdb_id > 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'anime_season_number_positive') then
    alter table public.anime add constraint anime_season_number_positive check (season_number > 0);
  end if;
end $$;
