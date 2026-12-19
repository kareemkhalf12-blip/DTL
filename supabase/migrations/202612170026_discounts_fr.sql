-- Discounts are controlled by the FR supervisor. Selected entries appear in
-- the home page "Sponsors" section. Existing rows and links keep working.

alter table discount_offers
  add column if not exists image_url text,
  add column if not exists discount_percent text,
  add column if not exists status text not null default 'active' check (status in ('active', 'inactive')),
  add column if not exists show_on_home boolean not null default false;

alter table discount_members
  add column if not exists image_url text,
  add column if not exists description text,
  add column if not exists status text not null default 'active' check (status in ('active', 'inactive')),
  add column if not exists show_on_home boolean not null default false,
  add column if not exists sort_order int not null default 0;

create index if not exists discount_members_sort_idx on discount_members (sort_order);
create index if not exists discount_offers_home_idx on discount_offers (show_on_home, sort_order);

-- FR supervisor owns the discounts; everyone keeps the public read.
drop policy "discounts admin" on discount_members;
create policy "discounts admin" on discount_members for all to authenticated
  using (is_fr_supervisor()) with check (is_fr_supervisor());

drop policy "discount offers admin" on discount_offers;
create policy "discount offers admin" on discount_offers for all to authenticated
  using (is_fr_supervisor()) with check (is_fr_supervisor());

-- FR supervisor may upload discount/sponsor images under discounts/.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    execute $sql$create policy "discount files insert" on storage.objects for insert to authenticated
      with check (bucket_id = 'media' and name like 'discounts/%' and public.is_fr_supervisor())$sql$;
    execute $sql$create policy "discount files update" on storage.objects for update to authenticated
      using (bucket_id = 'media' and name like 'discounts/%' and public.is_fr_supervisor())$sql$;
    execute $sql$create policy "discount files delete" on storage.objects for delete to authenticated
      using (bucket_id = 'media' and name like 'discounts/%' and public.is_fr_supervisor())$sql$;
  end if;
end $$;
