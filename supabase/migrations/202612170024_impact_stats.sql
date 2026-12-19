-- Impact statistics shown on the home page (edited by Super Admin / HR / FR).
create table impact_stats (
  id int primary key default 1 check (id = 1),
  beneficiaries text not null default '15,000+',
  volunteers text not null default '500+',
  activities text not null default '40+',
  branches text not null default '2',
  updated_at timestamptz not null default now()
);

insert into impact_stats (id, beneficiaries, volunteers, activities, branches)
values (1, '15,000+', '500+', '40+', '2')
on conflict (id) do nothing;

alter table impact_stats enable row level security;
create policy "impact stats read" on impact_stats for select to anon, authenticated using (true);
create policy "impact stats write" on impact_stats for update to authenticated
  using (is_super_admin() or is_hr_supervisor() or is_fr_supervisor())
  with check (is_super_admin() or is_hr_supervisor() or is_fr_supervisor());

grant select on impact_stats to anon;
grant select, update on impact_stats to authenticated;
