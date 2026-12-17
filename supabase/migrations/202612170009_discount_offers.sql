-- Partner discount offers shown in the site.html popup (previously hardcoded).

create table discount_offers (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  offer text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

alter table discount_offers enable row level security;

create policy "discount offers read" on discount_offers for select to anon, authenticated using (true);
create policy "discount offers admin" on discount_offers for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

grant select on discount_offers to anon;
grant select, insert, update, delete on discount_offers to authenticated;

create index if not exists discount_offers_sort_idx on discount_offers (sort_order);
