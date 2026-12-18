-- Direct contact: editable settings + messages received from the home page form.
-- Managed by the Super Admin, HR supervisors and FR (fundraising) supervisors.

create or replace function public.is_fr_supervisor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p join committees c on c.id = p.committee_id
    where p.id = auth.uid() and p.status = 'active' and p.role = 'supervisor' and c.code = 'FR'
  )
$$;

create table contact_settings (
  id int primary key default 1 check (id = 1),
  whatsapp_url text,
  email text,
  location text,
  updated_at timestamptz not null default now()
);

insert into contact_settings (id, whatsapp_url, email, location) values (
  1,
  'https://wa.me/?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%20%D9%81%D8%B1%D9%8A%D9%82%20Doctors%20Towards%20Life',
  'contact@doctors-dtl.org',
  'محافظة البحيرة (كوم حمادة - دمنهور)'
) on conflict (id) do nothing;

alter table contact_settings enable row level security;
create policy "contact settings read" on contact_settings for select to anon, authenticated using (true);
create policy "contact settings write" on contact_settings for update to authenticated
  using (is_super_admin() or is_hr_supervisor() or is_fr_supervisor())
  with check (is_super_admin() or is_hr_supervisor() or is_fr_supervisor());
grant select on contact_settings to anon;
grant select, update on contact_settings to authenticated;

create table contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text not null,
  subject text,
  message text not null,
  status text not null default 'new' check (status in ('new', 'read')),
  created_at timestamptz not null default now()
);

alter table contact_messages enable row level security;

-- The home page form is public; basic shape limits instead of an open table.
create policy "contact messages insert" on contact_messages for insert to anon, authenticated
  with check (
    length(name) between 1 and 200
    and length(contact) between 1 and 200
    and length(message) between 1 and 5000
  );
create policy "contact messages read" on contact_messages for select to authenticated
  using (is_super_admin() or is_hr_supervisor() or is_fr_supervisor());
create policy "contact messages update" on contact_messages for update to authenticated
  using (is_super_admin() or is_hr_supervisor() or is_fr_supervisor())
  with check (is_super_admin() or is_hr_supervisor() or is_fr_supervisor());
create policy "contact messages delete" on contact_messages for delete to authenticated
  using (is_super_admin() or is_hr_supervisor() or is_fr_supervisor());

grant insert on contact_messages to anon, authenticated;
grant select, update, delete on contact_messages to authenticated;
create index contact_messages_created_at_idx on contact_messages (created_at);

-- Donation channels shown on the home page (edited by Super Admin / HR / FR).
create table donation_settings (
  id int primary key default 1 check (id = 1),
  bank_name text,
  vodafone_cash text,
  instapay text,
  hotline text,
  note text,
  updated_at timestamptz not null default now()
);

insert into donation_settings (id, bank_name, vodafone_cash, instapay, hotline, note) values (
  1,
  'محافظة البحيرة',
  '01032078814',
  '01149623989',
  '01032078814',
  'لا نطلب أي بيانات بنكية عبر الموقع — التنسيق يتم مع الإدارة مباشرة.'
) on conflict (id) do nothing;

alter table donation_settings enable row level security;
create policy "donation settings read" on donation_settings for select to anon, authenticated using (true);
create policy "donation settings write" on donation_settings for update to authenticated
  using (is_super_admin() or is_hr_supervisor() or is_fr_supervisor())
  with check (is_super_admin() or is_hr_supervisor() or is_fr_supervisor());
grant select on donation_settings to anon;
grant select, update on donation_settings to authenticated;
