-- Additive server health history; existing tables and data remain untouched.
create table if not exists public.server_health (
  slot_id integer primary key check (slot_id between 1 and 5),
  label text not null,
  status text not null check (status in ('online', 'error', 'disabled')),
  http_status integer,
  latency_ms integer,
  checked_at timestamptz not null default now(),
  detail text
);

alter table public.server_health enable row level security;

drop policy if exists "Admins can read server health" on public.server_health;
create policy "Admins can read server health"
  on public.server_health for select
  using (public.is_admin());

drop policy if exists "Admins can insert server health" on public.server_health;
create policy "Admins can insert server health"
  on public.server_health for insert
  with check (public.is_admin());

drop policy if exists "Admins can update server health" on public.server_health;
create policy "Admins can update server health"
  on public.server_health for update
  using (public.is_admin()) with check (public.is_admin());
