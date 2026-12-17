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
