-- Super Admin management: membership, titles, projects, feedback, annual board.

create type membership_status as enum ('active', 'volunteer', 'suspended', 'alumni');
alter table profiles add column membership_status membership_status not null default 'active';

create table titles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table member_titles (
  profile_id uuid not null references profiles(id) on delete cascade,
  title_id uuid not null references titles(id) on delete cascade,
  primary key (profile_id, title_id)
);

create table projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table project_media (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  kind text not null check (kind in ('image', 'video')),
  url text not null,
  created_at timestamptz not null default now()
);

create table project_members (
  project_id uuid not null references projects(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  role_title text,
  primary key (project_id, profile_id)
);

create table feedback (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);

alter table board_members add column year int;

-- ---------------------------------------------------------------------------
-- RLS for the admin management tables
-- ---------------------------------------------------------------------------
alter table titles enable row level security;
alter table member_titles enable row level security;
alter table projects enable row level security;
alter table project_media enable row level security;
alter table project_members enable row level security;
alter table feedback enable row level security;

create policy "titles read" on titles for select to authenticated using (true);
create policy "titles admin" on titles for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

create policy "member titles read" on member_titles for select to authenticated using (true);
create policy "member titles admin" on member_titles for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

create policy "projects read" on projects for select to authenticated using (true);
create policy "projects admin" on projects for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

create policy "project media read" on project_media for select to authenticated using (true);
create policy "project media admin" on project_media for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

create policy "project members read" on project_members for select to authenticated using (true);
create policy "project members admin" on project_members for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

-- Feedback: a member submits their own; HR supervisors read their branch's; Super Admin all.
create or replace function public.is_active_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles where id = auth.uid() and role = 'member' and status = 'active'
  )
$$;

create or replace function public.can_read_feedback_of(p_profile uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p
    where p.id = p_profile and is_hr_supervisor_of(p.branch_id)
  )
$$;

create policy "feedback insert" on feedback for insert to authenticated
  with check (profile_id = auth.uid() and is_active_member());
create policy "feedback read" on feedback for select to authenticated
  using (is_super_admin() or profile_id = auth.uid() or can_read_feedback_of(profile_id));
create policy "feedback delete" on feedback for delete to authenticated
  using (is_super_admin());

-- DML is granted as in Supabase's convention; RLS policies decide who may use it
grant select, insert, update, delete on titles, member_titles, projects, project_media, project_members to authenticated;
grant select, insert, delete on feedback to authenticated;

-- The guard now also protects membership_status from member/supervisor edits.
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- direct database access (SQL editor, migrations, service role) is trusted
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
