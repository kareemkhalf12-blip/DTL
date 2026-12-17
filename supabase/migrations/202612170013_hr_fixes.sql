-- Review fixes for the HR scope.
--
-- 1) HR files are private: they are excluded from the public read policy and
--    served through signed URLs (super admin or the branch's HR supervisor).
-- 2) HR supervisors may upload media for the modules they manage.
-- 3) Deleting a member also deletes the auth account (no orphan).

-- 1) Storage read rules -----------------------------------------------------
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    execute $sql$drop policy "media public read" on storage.objects$sql$;
    execute $sql$create policy "media public read" on storage.objects for select
      using (bucket_id = 'media' and name not like 'hr-files/%')$sql$;
    execute $sql$create policy "hr files object read" on storage.objects for select to authenticated
      using (
        bucket_id = 'media' and name like 'hr-files/%' and (
          public.is_super_admin()
          or exists (
            select 1 from public.hr_files f
            join public.profiles p on p.id = f.profile_id
            where f.url = storage.objects.name
              and public.is_hr_supervisor_of(p.branch_id)
          )
        )
      )$sql$;

    -- 2) HR supervisor uploads for the modules they manage
    execute $sql$create policy "media hr supervisor insert" on storage.objects for insert to authenticated
      with check (bucket_id = 'media' and public.is_hr_supervisor()
        and (name like 'courses/%' or name like 'projects/%' or name like 'activities/%'))$sql$;
    execute $sql$create policy "media hr supervisor update" on storage.objects for update to authenticated
      using (bucket_id = 'media' and public.is_hr_supervisor()
        and (name like 'courses/%' or name like 'projects/%' or name like 'activities/%'))
      with check (bucket_id = 'media' and public.is_hr_supervisor()
        and (name like 'courses/%' or name like 'projects/%' or name like 'activities/%'))$sql$;
    execute $sql$create policy "media hr supervisor delete" on storage.objects for delete to authenticated
      using (bucket_id = 'media' and public.is_hr_supervisor()
        and (name like 'courses/%' or name like 'projects/%' or name like 'activities/%'))$sql$;
  end if;
end $$;

-- 3) Deleting a member removes the auth account too (profiles cascades).
create or replace function public.delete_member(p_profile uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_branch uuid;
  v_role user_role;
begin
  select branch_id, role into v_branch, v_role from profiles where id = p_profile;
  if v_role is null then
    raise exception 'العضو غير موجود';
  end if;
  if not (is_super_admin() or is_hr_supervisor_of(v_branch)) then
    raise exception 'غير مسموح';
  end if;
  if v_role <> 'member' then
    raise exception 'يمكن حذف الأعضاء فقط';
  end if;
  delete from auth.users where id = p_profile;
end $$;

revoke execute on function public.delete_member(uuid) from anon;
