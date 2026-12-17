-- RLS and privilege guards for the DTL platform.
-- Every rule here is enforced by Postgres; the frontend only mirrors it.

-- ---------------------------------------------------------------------------
-- 1) Helpers (security definer so they can read profiles without recursing
--    into profiles' own RLS policies)
-- ---------------------------------------------------------------------------
create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles
    where id = auth.uid() and role = 'super_admin' and status = 'active'
  )
$$;

create or replace function public.is_hr_supervisor_of(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from profiles p
    join committees c on c.id = p.committee_id
    where p.id = auth.uid()
      and p.status = 'active'
      and p.role = 'supervisor'
      and p.branch_id = b
      and c.code = 'HR'
  )
$$;

create or replace function public.is_pharmacy_supervisor_of(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from profiles p
    join committees c on c.id = p.committee_id
    where p.id = auth.uid()
      and p.status = 'active'
      and p.role = 'supervisor'
      and p.branch_id = b
      and c.kind = 'pharmacy'
  )
$$;

-- Content rows record their author automatically (server-side, not from the client)
alter table activities alter column created_by set default auth.uid();
alter table pharmacies alter column created_by set default auth.uid();
alter table board_members alter column created_by set default auth.uid();

-- ---------------------------------------------------------------------------
-- 2) New auth user -> pending profile. The role is capped here: the client
--    can never ask for admin, and the status always starts pending.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_branch uuid;
  v_committee uuid;
begin
  begin
    v_branch := nullif(meta->>'branch_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'بيانات الفرع غير صحيحة';
  end;
  begin
    v_committee := nullif(meta->>'committee_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'بيانات اللجنة غير صحيحة';
  end;
  if v_committee is not null and not exists (
    select 1 from committees where id = v_committee and branch_id = v_branch
  ) then
    raise exception 'اللجنة لا تتبع هذا الفرع';
  end if;
  insert into profiles (id, full_name, phone, role, branch_id, committee_id, status)
  values (
    new.id,
    coalesce(nullif(meta->>'full_name', ''), 'مستخدم'),
    meta->>'phone',
    case when meta->>'requested_role' = 'supervisor' then 'supervisor'::user_role else 'member'::user_role end,
    v_branch,
    v_committee,
    'pending'
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 3) Guard trigger on profiles: RLS says *which rows* may change, this says
--    *which columns* and *to what*.
-- ---------------------------------------------------------------------------
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- direct database access (SQL editor, migrations, service role) is trusted
  if auth.uid() is null then return new; end if;
  if is_super_admin() then return new; end if;
  if new.role <> old.role
     or new.branch_id is distinct from old.branch_id
     or new.committee_id is distinct from old.committee_id then
    raise exception 'غير مسموح بتغيير الدور أو الفرع أو اللجنة';
  end if;
  if new.status <> old.status then
    if not (is_hr_supervisor_of(old.branch_id) and old.role = 'member'
            and new.status in ('active', 'rejected')) then
      raise exception 'غير مسموح بتغيير حالة هذا الحساب';
    end if;
    return new;
  end if;
  if new.id <> auth.uid() then
    raise exception 'غير مسموح';
  end if;
  return new;
end $$;

create trigger guard_profile_update before update on profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------------------
-- 4) Enable RLS on every table
-- ---------------------------------------------------------------------------
alter table branches enable row level security;
alter table committees enable row level security;
alter table profiles enable row level security;
alter table board_members enable row level security;
alter table activities enable row level security;
alter table pharmacies enable row level security;

-- ---------------------------------------------------------------------------
-- 5) Policies
-- ---------------------------------------------------------------------------

-- Public structure: readable by everyone; only Super Admin changes it
create policy "branches read" on branches for select to anon, authenticated using (true);
create policy "branches admin" on branches for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

create policy "committees read" on committees for select to anon, authenticated using (true);
create policy "committees admin" on committees for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

-- Profiles: own row, Super Admin everything, HR supervisor sees own branch
create policy "profiles select" on profiles for select to authenticated
  using (id = auth.uid() or is_super_admin() or is_hr_supervisor_of(branch_id));

create policy "profiles update" on profiles for update to authenticated
  using (id = auth.uid() or is_super_admin() or (is_hr_supervisor_of(branch_id) and role = 'member'))
  with check (id = auth.uid() or is_super_admin() or (is_hr_supervisor_of(branch_id) and role = 'member'));

create policy "profiles delete" on profiles for delete to authenticated
  using (is_super_admin());

-- No insert policy: handle_new_user() is the only creator of profiles

-- Board members: public read, Super Admin writes
create policy "board members read" on board_members for select to anon, authenticated using (true);
create policy "board members admin" on board_members for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

-- Activities: public read; HR supervisors of the branch (+ Super Admin) write
create policy "activities read" on activities for select to anon, authenticated using (true);
create policy "activities insert" on activities for insert to authenticated
  with check (created_by = auth.uid() and (is_super_admin() or is_hr_supervisor_of(branch_id)));
create policy "activities update" on activities for update to authenticated
  using (is_super_admin() or is_hr_supervisor_of(branch_id))
  with check (is_super_admin() or is_hr_supervisor_of(branch_id));
create policy "activities delete" on activities for delete to authenticated
  using (is_super_admin() or is_hr_supervisor_of(branch_id));

-- Pharmacies: public read; pharmacy supervisors of the branch (+ Super Admin) write
create policy "pharmacies read" on pharmacies for select to anon, authenticated using (true);
create policy "pharmacies insert" on pharmacies for insert to authenticated
  with check (created_by = auth.uid() and (is_super_admin() or is_pharmacy_supervisor_of(branch_id)));
create policy "pharmacies update" on pharmacies for update to authenticated
  using (is_super_admin() or is_pharmacy_supervisor_of(branch_id))
  with check (is_super_admin() or is_pharmacy_supervisor_of(branch_id));
create policy "pharmacies delete" on pharmacies for delete to authenticated
  using (is_super_admin() or is_pharmacy_supervisor_of(branch_id));

-- ---------------------------------------------------------------------------
-- 6) Grants (Supabase's anon/authenticated roles; RLS still filters rows)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on branches, committees, board_members, activities, pharmacies to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
