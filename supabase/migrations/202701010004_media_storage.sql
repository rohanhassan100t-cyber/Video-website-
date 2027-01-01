-- Supabase Storage bucket for optimized site media. Existing buckets are untouched.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 20971520, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;

drop policy if exists "Public can read VidBinge media" on storage.objects;
create policy "Public can read VidBinge media" on storage.objects
for select using (bucket_id = 'media');

drop policy if exists "Admins can upload VidBinge media" on storage.objects;
create policy "Admins can upload VidBinge media" on storage.objects
for insert to authenticated with check (bucket_id = 'media' and public.is_admin());

drop policy if exists "Admins can update VidBinge media" on storage.objects;
create policy "Admins can update VidBinge media" on storage.objects
for update to authenticated using (bucket_id = 'media' and public.is_admin())
with check (bucket_id = 'media' and public.is_admin());

drop policy if exists "Admins can delete VidBinge media" on storage.objects;
create policy "Admins can delete VidBinge media" on storage.objects
for delete to authenticated using (bucket_id = 'media' and public.is_admin());
