-- HR supervisor modules: invite codes, courses, HR files, activity sheet,
-- and the policy changes that give HR cross-branch feedback/projects.

-- 1) Suspended accounts (freeze)
alter type account_status add value if not exists 'suspended';

-- 2) Helpers
create or replace function public.is_hr_supervisor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p join committees c on c.id = p.committee_id
    where p.id = auth.uid() and p.status = 'active' and p.role = 'supervisor' and c.code = 'HR'
  )
$$;

create or replace function public.is_hr_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p join committees c on c.id = p.committee_id
    where p.id = auth.uid() and p.status = 'active' and p.role = 'member' and c.code = 'HR'
  )
$$;

-- 3) Invite codes (supervisor and member registration)
create table invite_codes (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references committees(id) on delete cascade,
  target_role user_role not null check (target_role in ('supervisor', 'member')),
  code text not null unique,
  max_uses int not null default 1 check (max_uses > 0),
  used_count int not null default 0,
  expires_at timestamptz,
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table invite_codes enable row level security;
create policy "codes read" on invite_codes for select to authenticated
  using (is_super_admin() or is_hr_supervisor());
create policy "codes admin" on invite_codes for all to authenticated
  using (is_super_admin() or is_hr_supervisor())
  with check (is_super_admin() or is_hr_supervisor());
grant select, insert, update, delete on invite_codes to authenticated;
create index if not exists invite_codes_committee_id_idx on invite_codes (committee_id);

-- 4) Courses (readable by everyone, managed by HR)
create table courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  image_url text,
  video_url text,
  drive_url text,
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table courses enable row level security;
create policy "courses read" on courses for select to authenticated using (true);
create policy "courses write" on courses for all to authenticated
  using (is_super_admin() or is_hr_supervisor())
  with check (is_super_admin() or is_hr_supervisor());
grant select, insert, update, delete on courses to authenticated;

-- 5) HR file repository (uploaded by HR members)
create table hr_files (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  title text not null,
  department text,
  file_type text,
  url text not null,
  created_at timestamptz not null default now()
);

alter table hr_files enable row level security;
create policy "hr files insert" on hr_files for insert to authenticated
  with check (profile_id = auth.uid() and is_hr_member());
create policy "hr files read" on hr_files for select to authenticated
  using (
    is_super_admin()
    or profile_id = auth.uid()
    or exists (select 1 from profiles p where p.id = hr_files.profile_id and is_hr_supervisor_of(p.branch_id))
  );
grant select, insert on hr_files to authenticated;
create index if not exists hr_files_profile_id_idx on hr_files (profile_id);

-- 6) Member activity sheet (notes HR keeps about each member)
create table member_activity_sheet (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  notes text,
  activity_date date not null default current_date,
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table member_activity_sheet enable row level security;
create policy "sheet read" on member_activity_sheet for select to authenticated
  using (
    profile_id = auth.uid() or is_super_admin()
    or exists (select 1 from profiles p where p.id = member_activity_sheet.profile_id and is_hr_supervisor_of(p.branch_id))
  );
create policy "sheet write" on member_activity_sheet for all to authenticated
  using (
    is_super_admin()
    or exists (select 1 from profiles p where p.id = member_activity_sheet.profile_id and is_hr_supervisor_of(p.branch_id))
  )
  with check (
    is_super_admin()
    or exists (select 1 from profiles p where p.id = member_activity_sheet.profile_id and is_hr_supervisor_of(p.branch_id))
  );
grant select, insert, update, delete on member_activity_sheet to authenticated;
create index if not exists member_activity_sheet_profile_id_idx on member_activity_sheet (profile_id);

-- 7) Feedback: HR reads every branch (like Super Admin)
drop policy "feedback read" on feedback;
create policy "feedback read" on feedback for select to authenticated
  using (is_super_admin() or profile_id = auth.uid() or is_hr_supervisor());

-- 8) Projects: HR gets the same rights as Super Admin
drop policy "projects admin" on projects;
create policy "projects admin" on projects for all to authenticated
  using (is_super_admin() or is_hr_supervisor())
  with check (is_super_admin() or is_hr_supervisor());

drop policy "project media admin" on project_media;
create policy "project media admin" on project_media for all to authenticated
  using (is_super_admin() or is_hr_supervisor())
  with check (is_super_admin() or is_hr_supervisor());

drop policy "project members admin" on project_members;
create policy "project members admin" on project_members for all to authenticated
  using (is_super_admin() or is_hr_supervisor())
  with check (is_super_admin() or is_hr_supervisor());

-- 9) Profiles: HR can delete members of its branch; guard allows 'suspended'.
-- HR also reads every profile (needed to assign members to platform-wide projects);
-- writes stay branch-scoped.
create policy "profiles hr read" on profiles for select to authenticated
  using (is_hr_supervisor());
create policy "profiles hr delete" on profiles for delete to authenticated
  using (is_hr_supervisor_of(branch_id) and role = 'member');

create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if is_super_admin() then return new; end if;
  if new.role <> old.role
     or new.branch_id is distinct from old.branch_id
     or new.committee_id is distinct from old.committee_id
     or new.membership_status <> old.membership_status then
    raise exception 'غير مسموح بتغيير الدور أو الفرع أو اللجنة أو العضوية';
  end if;
  if new.status <> old.status then
    if not (is_hr_supervisor_of(old.branch_id) and old.role = 'member'
            and new.status in ('active', 'rejected', 'suspended')) then
      raise exception 'غير مسموح بتغيير حالة هذا الحساب';
    end if;
    return new;
  end if;
  if new.id <> auth.uid() then
    raise exception 'غير مسموح';
  end if;
  return new;
end $$;

-- 10) Storage: HR members may upload under hr-files/
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    execute $sql$create policy "media hr member insert" on storage.objects for insert to authenticated
      with check (bucket_id = 'media' and name like 'hr-files/%' and public.is_hr_member())$sql$;
  end if;
end $$;

-- 11) Registration: invite-code validation, auto-assignment and activation
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_code text := nullif(meta->>'invite_code', '');
  v_role user_role := case when meta->>'requested_role' = 'supervisor' then 'supervisor'::user_role else 'member'::user_role end;
  v_branch uuid;
  v_committee uuid;
  v_status account_status := 'pending';
  code_row invite_codes;
begin
  if v_code is not null then
    select * into code_row from invite_codes where code = v_code for update;
    if not found then
      raise exception 'كود الدعوة غير صحيح';
    end if;
    if code_row.target_role <> v_role then
      raise exception 'كود الدعوة غير مناسب لنوع الحساب';
    end if;
    if code_row.expires_at is not null and code_row.expires_at < now() then
      raise exception 'كود الدعوة منتهي';
    end if;
    if code_row.used_count >= code_row.max_uses then
      raise exception 'كود الدعوة استنفد عدد استخداماته';
    end if;
    update invite_codes set used_count = used_count + 1 where id = code_row.id;
    select branch_id into v_branch from committees where id = code_row.committee_id;
    v_committee := code_row.committee_id;
    v_status := 'active';
  else
    if v_role = 'supervisor' then
      raise exception 'كود الدعوة مطلوب لإنشاء حساب مشرف';
    end if;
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
  end if;

  insert into profiles (id, full_name, phone, role, branch_id, committee_id, status)
  values (
    new.id,
    coalesce(nullif(meta->>'full_name', ''), 'مستخدم'),
    meta->>'phone',
    v_role,
    v_branch,
    v_committee,
    v_status
  );
  return new;
end $$;
