-- Replace a member's titles atomically (one transaction: no window where the
-- delete succeeds and the insert fails, which would wipe the member's titles).

create or replace function public.set_member_titles(p_profile uuid, p_titles uuid[])
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_super_admin() then
    raise exception 'غير مسموح';
  end if;
  delete from member_titles
  where profile_id = p_profile and title_id <> all (p_titles);
  insert into member_titles (profile_id, title_id)
  select p_profile, t from unnest(p_titles) as t
  on conflict do nothing;
end $$;

revoke execute on function public.set_member_titles(uuid, uuid[]) from public;
grant execute on function public.set_member_titles(uuid, uuid[]) to authenticated;
