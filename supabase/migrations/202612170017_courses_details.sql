-- Courses list for members: branch scoping, publication, schedule and materials.

alter table courses
  add column branch_id uuid references branches(id) on delete cascade,
  add column instructor text,
  add column starts_at timestamptz,
  add column duration text,
  add column status text not null default 'upcoming' check (status in ('upcoming', 'ongoing', 'finished')),
  add column location text,
  add column link text,
  add column materials text[] not null default '{}',
  add column published boolean not null default false;

create index if not exists courses_branch_id_idx on courses (branch_id);

create or replace function public.my_branch_id() returns uuid
language sql stable security definer set search_path = public as $$
  select branch_id from profiles where id = auth.uid()
$$;

-- Members: only published courses of their own branch.
-- HR supervisors: their branch (published or not). Super Admin: everything.
drop policy "courses read" on courses;
create policy "courses read" on courses for select to authenticated
  using (
    is_super_admin()
    or is_hr_supervisor_of(branch_id)
    or (published and branch_id = my_branch_id())
  );

drop policy "courses write" on courses;
create policy "courses write" on courses for all to authenticated
  using (is_super_admin() or is_hr_supervisor_of(branch_id))
  with check (is_super_admin() or is_hr_supervisor_of(branch_id));
