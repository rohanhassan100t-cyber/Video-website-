-- Restrict alternate and VidLink sources to admins unless Personal Viewing Mode is ON.
drop policy if exists "Public can read active episode video sources" on public.episode_video_sources;
create policy "Public can read active episode video sources"
  on public.episode_video_sources for select
  using (
    public.is_admin()
    or (
      is_active = true
      and exists (
        select 1
        from public.site_settings s
        where s.key = 'personal_video_mode'
          and s.value ->> 'enabled' = 'true'
      )
    )
  );
