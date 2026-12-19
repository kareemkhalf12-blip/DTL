-- Pharmacy gallery + medicine sheet. The pharmacy team owns both; the rest of
-- the platform only reads (the home gallery is public read-only).

create or replace function public.is_pharmacy_team() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p join committees c on c.id = p.committee_id
    where p.id = auth.uid() and p.status = 'active' and c.kind = 'pharmacy'
  )
$$;

create table medicines (
  id uuid primary key default gen_random_uuid(),
  pharmacy_id uuid references pharmacies(id) on delete set null,
  trade_name text not null,
  scientific_name text,
  dosage_form text,
  strength text,
  usage text,
  indications text,
  contraindications text,
  side_effects text,
  warnings text,
  notes text,
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table medicines enable row level security;
create policy "medicines read" on medicines for select to anon, authenticated using (true);
create policy "medicines write" on medicines for all to authenticated
  using (is_pharmacy_team()) with check (is_pharmacy_team());

grant select on medicines to anon;
grant select, insert, update, delete on medicines to authenticated;
create index medicines_pharmacy_idx on medicines (pharmacy_id);
create index medicines_trade_idx on medicines (trade_name);
create index medicines_form_idx on medicines (dosage_form);

-- The pharmacy team (not only the supervisor) manages the gallery as well.
drop policy "pharmacies insert" on pharmacies;
drop policy "pharmacies update" on pharmacies;
drop policy "pharmacies delete" on pharmacies;
create policy "pharmacies insert" on pharmacies for insert to authenticated
  with check (created_by = auth.uid() and is_pharmacy_team());
create policy "pharmacies update" on pharmacies for update to authenticated
  using (is_pharmacy_team()) with check (is_pharmacy_team());
create policy "pharmacies delete" on pharmacies for delete to authenticated
  using (is_pharmacy_team());

-- Pharmacy images under pharmacies/ in the public media bucket.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    execute $sql$create policy "pharmacy files insert" on storage.objects for insert to authenticated
      with check (bucket_id = 'media' and name like 'pharmacies/%' and public.is_pharmacy_team())$sql$;
    execute $sql$create policy "pharmacy files update" on storage.objects for update to authenticated
      using (bucket_id = 'media' and name like 'pharmacies/%' and public.is_pharmacy_team())$sql$;
    execute $sql$create policy "pharmacy files delete" on storage.objects for delete to authenticated
      using (bucket_id = 'media' and name like 'pharmacies/%' and public.is_pharmacy_team())$sql$;
  end if;
end $$;
