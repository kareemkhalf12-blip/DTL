-- Quick Access (الوصول السريع): the Super Admin / HR Admin opens a committee
-- area read-only. While a session is open, every write by that user is rejected
-- on the server with 403 "Read-only view" - not just hidden in the UI.

create table quick_access_sessions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  branch_id uuid references branches(id) on delete set null,
  committee_id uuid references committees(id) on delete set null,
  area text not null check (area in ('supervisor', 'member')),
  viewed_profile_id uuid references profiles(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

alter table quick_access_sessions enable row level security;
create policy "quick access read" on quick_access_sessions for select to authenticated
  using (profile_id = auth.uid() or is_super_admin() or is_hr_supervisor());
grant select on quick_access_sessions to authenticated;
create index quick_access_sessions_profile_idx on quick_access_sessions (profile_id) where ended_at is null;

-- Is the caller currently in a read-only Quick Access view?
create or replace function public.in_quick_access() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from quick_access_sessions
    where profile_id = auth.uid() and ended_at is null
  )
$$;

-- Open a session (closes any previous one) and log it.
create or replace function public.start_quick_access(
  p_branch uuid, p_committee uuid, p_area text, p_member uuid default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not (is_super_admin() or is_hr_supervisor()) then
    raise exception 'غير مسموح' using errcode = '42501';
  end if;
  if p_area not in ('supervisor', 'member') then
    raise exception 'منطقة غير صحيحة' using errcode = '22023';
  end if;
  update quick_access_sessions set ended_at = now()
    where profile_id = auth.uid() and ended_at is null;
  insert into quick_access_sessions (branch_id, committee_id, area, viewed_profile_id)
    values (p_branch, p_committee, p_area, p_member)
    returning id into v_id;
  insert into audit_log (actor_id, action, entity, entity_id, meta)
    values (auth.uid(), 'quick_access_start', 'quick_access_session', v_id,
      jsonb_build_object('branch', p_branch, 'committee', p_committee, 'area', p_area, 'member', p_member));
  return v_id;
end $$;

create or replace function public.end_quick_access() returns void
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from quick_access_sessions
    where profile_id = auth.uid() and ended_at is null
    order by started_at desc limit 1;
  if v_id is null then return; end if;
  update quick_access_sessions set ended_at = now() where id = v_id;
  insert into audit_log (actor_id, action, entity, entity_id)
    values (auth.uid(), 'quick_access_end', 'quick_access_session', v_id);
end $$;

revoke execute on function public.start_quick_access(uuid, uuid, text, uuid) from anon;
revoke execute on function public.end_quick_access() from anon;

-- One guard on every data table: any write while in Quick Access is refused.
create or replace function public.quick_access_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from quick_access_sessions where profile_id = auth.uid() and ended_at is null) then
    raise exception 'Read-only view' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

do $$
declare t record;
begin
  for t in
    select tablename from pg_tables
    where schemaname = 'public'
      and tablename not in ('quick_access_sessions', 'audit_log')
  loop
    execute format(
      'create trigger quick_access_readonly before insert or update or delete on public.%I
         for each row execute function public.quick_access_guard()', t.tablename);
  end loop;
end $$;
