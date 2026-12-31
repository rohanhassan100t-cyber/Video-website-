alter table public.anime
  add column if not exists fan_dub boolean not null default false;

create index if not exists anime_fan_dub_idx
  on public.anime (fan_dub, title)
  where fan_dub = true;
