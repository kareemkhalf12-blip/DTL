-- Quick Access: read a target profile while a read-only session is open.
-- The caller must be Super Admin or HR, and must have an open session.

create or replace function public.quick_access_profile(p_profile uuid)
returns table (
  id uuid, full_name text, phone text, role user_role, status account_status,
  membership_status membership_status, avatar_url text,
  branch_id uuid, committee_id uuid, branch_name text, branch_slug text, committee_code text
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_super_admin() or is_hr_supervisor()) then
    raise exception 'غير مسموح' using errcode = '42501';
  end if;
  if not exists (select 1 from quick_access_sessions where profile_id = auth.uid() and ended_at is null) then
    raise exception 'افتح الوصول السريع أولاً' using errcode = '42501';
  end if;
  return query
    select p.id, p.full_name, p.phone, p.role, p.status, p.membership_status, p.avatar_url,
           p.branch_id, p.committee_id, b.name, b.slug, c.code
    from profiles p
    left join branches b on b.id = p.branch_id
    left join committees c on c.id = p.committee_id
    where p.id = p_profile;
end $$;

revoke execute on function public.quick_access_profile(uuid) from anon;

-- Safety: a forgotten session expires after 2 hours instead of locking writes forever.
create or replace function public.in_quick_access() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from quick_access_sessions
    where profile_id = auth.uid() and ended_at is null
      and started_at > now() - interval '2 hours'
  )
$$;

create or replace function public.quick_access_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from quick_access_sessions
    where profile_id = auth.uid() and ended_at is null
      and started_at > now() - interval '2 hours'
  ) then
    raise exception 'Read-only view' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
