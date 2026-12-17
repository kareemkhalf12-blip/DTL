-- Run this ONCE in the Supabase SQL editor to add convoy media (images/videos)
-- to a database that was already installed. Fresh installs get it from install.sql.

begin;

alter table activities add column if not exists video_url text;

create table if not exists activity_media (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references activities(id) on delete cascade,
  kind text not null check (kind in ('image', 'video')),
  url text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists activity_media_activity_id_idx on activity_media (activity_id);

alter table activity_media enable row level security;

create policy "activity media read" on activity_media for select to anon, authenticated using (true);

create policy "activity media insert" on activity_media for insert to authenticated
  with check (is_super_admin() or exists (
    select 1 from activities a where a.id = activity_id and is_hr_supervisor_of(a.branch_id)
  ));

create policy "activity media update" on activity_media for update to authenticated
  using (is_super_admin() or exists (
    select 1 from activities a where a.id = activity_id and is_hr_supervisor_of(a.branch_id)
  ))
  with check (is_super_admin() or exists (
    select 1 from activities a where a.id = activity_id and is_hr_supervisor_of(a.branch_id)
  ));

create policy "activity media delete" on activity_media for delete to authenticated
  using (is_super_admin() or exists (
    select 1 from activities a where a.id = activity_id and is_hr_supervisor_of(a.branch_id)
  ));

grant select on activity_media to anon;
grant select, insert, update, delete on activity_media to authenticated;

commit;
