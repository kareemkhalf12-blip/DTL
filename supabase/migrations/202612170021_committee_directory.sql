-- Public committee directory: any signed-in user may see a committee's active
-- supervisors and members (name + role only - no phone or other data).
-- Direct reads of `profiles` stay private (own row / HR / Super Admin).

create or replace function public.committee_directory(p_branch_slug text, p_committee_code text)
returns table (id uuid, full_name text, role user_role, status account_status)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.role, p.status
  from profiles p
  join committees c on c.id = p.committee_id
  join branches b on b.id = c.branch_id
  where b.slug = p_branch_slug
    and c.code = p_committee_code
    and p.status = 'active'
  order by (p.role = 'supervisor') desc, p.full_name
$$;

revoke execute on function public.committee_directory(text, text) from anon;
grant execute on function public.committee_directory(text, text) to authenticated;
