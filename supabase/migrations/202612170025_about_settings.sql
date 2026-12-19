-- About Us section: editable content managed by Super Admin.
create table about_settings (
  id int primary key default 1 check (id = 1),
  title text not null default 'من نحن',
  subtitle text not null default 'منظومة شبابية طبية تطوعية رائدة تصنع الفارق في المجتمع الطبي والمدني',
  content text not null default 'مجموعة من طلاب وخريجي المجال الطبي تهدف إلى تنمية وتطوير أفراد المجتمع الطبي...',
  updated_at timestamptz not null default now()
);

insert into about_settings (id, title, subtitle, content)
values (1, 'من نحن', 'منظومة شبابية طبية تطوعية رائدة تصنع الفارق في المجتمع الطبي والمدني', 'مجموعة من طلاب وخريجي المجال الطبي تهدف إلى تنمية وتطوير أفراد المجتمع الطبي عن طريق تقديم خدمات طبية وتوعوية رائدة ومتميزة للمجتمع المصري، تحت شعارنا الدائم قادرين نغير. نعمل من خلال برامج تدريبية متكاملة وقوافل طبية وحملات ميدانية تهدف لتعزيز صحة المجتمع وبناء كوادر طبية مسؤولة.')
on conflict (id) do nothing;

alter table about_settings enable row level security;
create policy "about settings read" on about_settings for select to anon, authenticated using (true);
create policy "about settings write" on about_settings for update to authenticated
  using (is_super_admin())
  with check (is_super_admin());

grant select on about_settings to anon;
grant select, update on about_settings to authenticated;
