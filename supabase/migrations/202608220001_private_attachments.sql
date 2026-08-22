insert into storage.buckets (id, name, public, file_size_limit)
values ('lanji-attachments', 'lanji-attachments', false, 20971520)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit;

create policy "Users can read their own Lanji attachments"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'lanji-attachments'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Users can upload their own Lanji attachments"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'lanji-attachments'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Users can update their own Lanji attachments"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'lanji-attachments'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'lanji-attachments'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Users can delete their own Lanji attachments"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'lanji-attachments'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
