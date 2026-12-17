-- Member-discount directory (previously hardcoded in site.html).
-- legacy_id keeps the existing ?id=N links working.

create table discount_members (
  id uuid primary key default gen_random_uuid(),
  legacy_id int not null unique,
  full_name text not null,
  position text,
  family_members text[] not null default '{}',
  discount text,
  created_at timestamptz not null default now()
);

alter table discount_members enable row level security;

-- Same visibility as before: the discount page is public.
create policy "discounts read" on discount_members for select to anon, authenticated using (true);
create policy "discounts admin" on discount_members for all to authenticated
  using (is_super_admin()) with check (is_super_admin());

grant select on discount_members to anon;
grant select, insert, update, delete on discount_members to authenticated;
