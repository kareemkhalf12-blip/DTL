-- Supabase Storage bucket for uploaded media (project photos/videos, board images).
-- Guarded so plain-Postgres test databases without the storage schema skip it.

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    execute $sql$insert into storage.buckets (id, name, public)
                 values ('media', 'media', true)
                 on conflict (id) do nothing$sql$;
    execute $sql$create policy "media public read" on storage.objects
                 for select using (bucket_id = 'media')$sql$;
    execute $sql$create policy "media super admin insert" on storage.objects
                 for insert to authenticated
                 with check (bucket_id = 'media' and public.is_super_admin())$sql$;
    execute $sql$create policy "media super admin update" on storage.objects
                 for update to authenticated
                 using (bucket_id = 'media' and public.is_super_admin())$sql$;
    execute $sql$create policy "media super admin delete" on storage.objects
                 for delete to authenticated
                 using (bucket_id = 'media' and public.is_super_admin())$sql$;
  end if;
end $$;
