-- Profile photos: every user may upload their own avatar under avatars/<uid>/.
-- Public read (they are shown across the platform), like the rest of the media bucket.

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    execute $sql$create policy "avatars insert" on storage.objects for insert to authenticated
      with check (bucket_id = 'media' and name like 'avatars/%'
        and (storage.foldername(name))[2] = auth.uid()::text)$sql$;
    execute $sql$create policy "avatars update" on storage.objects for update to authenticated
      using (bucket_id = 'media' and name like 'avatars/%'
        and (storage.foldername(name))[2] = auth.uid()::text)
      with check (bucket_id = 'media' and name like 'avatars/%'
        and (storage.foldername(name))[2] = auth.uid()::text)$sql$;
  end if;
end $$;
