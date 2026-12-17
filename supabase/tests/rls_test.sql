-- RLS verification for the DTL platform (run in the Supabase SQL editor).
--
-- Prerequisites:
--   1. Migrations 202612170001_schema.sql and 202612170002_rls.sql applied, seed.sql run.
--   2. These test accounts registered through register.html (all with distinct full names).
--      Supervisor accounts now REQUIRE an invite code: create codes first, e.g.
--        insert into invite_codes (committee_id, target_role, code, max_uses)
--        select id, 'supervisor', 'TEST-HR-KOM', 10 from committees
--        where code = 'HR' and branch_id = (select id from branches where slug = 'komhamada');
--      then register each supervisor with its code:
--      - 'Test Super'      (Super Admin will be granted below)
--      - 'HR Kom'          (supervisor - HR - كوم حمادة)
--      - 'HR Dam'          (supervisor - HR - دمنهور)
--      - 'PR Kom'          (supervisor - PR - كوم حمادة)
--      - 'Pharmacy Kom'    (supervisor - فريق الصيدلة - كوم حمادة)
--      - 'Member Kom'      (عضو - PR - كوم حمادة - no code needed)
--   3. Replace the names below if you used different ones.
--
-- The script runs inside a transaction and ROLLBACKs at the end: no data is left behind.
-- Any FAIL raises an exception and aborts the script before the rollback.

begin;

-- IDs and branch ids as session settings (survive SET ROLE)
select
  set_config('dtl.super',     (select id::text from profiles where full_name = 'Test Super'),    false),
  set_config('dtl.hr_kom',    (select id::text from profiles where full_name = 'HR Kom'),        false),
  set_config('dtl.hr_dam',    (select id::text from profiles where full_name = 'HR Dam'),        false),
  set_config('dtl.pr_kom',    (select id::text from profiles where full_name = 'PR Kom'),        false),
  set_config('dtl.ph_kom',    (select id::text from profiles where full_name = 'Pharmacy Kom'),  false),
  set_config('dtl.member',    (select id::text from profiles where full_name = 'Member Kom'),    false),
  set_config('dtl.b_kom',     (select id::text from branches where slug = 'komhamada'),          false),
  set_config('dtl.b_dam',     (select id::text from branches where slug = 'damanhour'),          false);

create function pg_temp.expect(actual bigint, expected bigint, label text) returns void
language plpgsql as $$
begin
  if actual <> expected then
    raise exception 'FAIL: % (expected %, got %)', label, expected, actual;
  end if;
  raise notice 'PASS: %', label;
end $$;

-- Bootstrap (direct database access is trusted by the guard trigger)
update profiles set role = 'super_admin', status = 'active' where id = current_setting('dtl.super')::uuid;
update profiles set status = 'active'
where id in (current_setting('dtl.hr_kom')::uuid, current_setting('dtl.hr_dam')::uuid,
             current_setting('dtl.pr_kom')::uuid, current_setting('dtl.ph_kom')::uuid);

-- ---------------------------------------------------------------------------
-- Scoping: HR supervisor approves members of their own branch only
-- ---------------------------------------------------------------------------
set role authenticated;

select set_config('request.jwt.claim.sub', current_setting('dtl.hr_dam'), false);
with upd as (
  update profiles set status = 'active' where id = current_setting('dtl.member')::uuid returning 1
)
select pg_temp.expect((select count(*) from upd), 0, 'HR of دمنهور cannot approve a كوم حمادة member');

select set_config('request.jwt.claim.sub', current_setting('dtl.hr_kom'), false);
with upd as (
  update profiles set status = 'active' where id = current_setting('dtl.member')::uuid returning 1
)
select pg_temp.expect((select count(*) from upd), 1, 'HR of كوم حمادة approves its own member');

-- A member sees only their own profile row
select set_config('request.jwt.claim.sub', current_setting('dtl.member'), false);
select pg_temp.expect(count(*), 1, 'member reads only their own profile') from profiles;

-- Role escalation is refused even while approving
do $$
begin
  begin
    update profiles set role = 'super_admin' where id = current_setting('dtl.member')::uuid;
    raise notice 'FAIL: role escalation was allowed';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS: role escalation blocked (%)', sqlerrm;
  end;
end $$;

-- ---------------------------------------------------------------------------
-- Activities: HR supervisors of the branch (+ Super Admin) only
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', current_setting('dtl.hr_kom'), false);
with ins as (
  insert into activities (branch_id, title, category)
  values (current_setting('dtl.b_kom')::uuid, 'اختبار HR', 'قوافل') returning 1
)
select pg_temp.expect((select count(*) from ins), 1, 'HR supervisor adds an activity to their branch');

do $$
begin
  begin
    insert into activities (branch_id, title, category)
    values (current_setting('dtl.b_dam')::uuid, 'اختبار فرع تاني', 'قوافل');
    raise notice 'FAIL: HR wrote to the other branch';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS: HR cannot write to the other branch';
  end;
end $$;

select set_config('request.jwt.claim.sub', current_setting('dtl.pr_kom'), false);
do $$
begin
  begin
    insert into activities (branch_id, title, category)
    values (current_setting('dtl.b_kom')::uuid, 'اختبار PR', 'قوافل');
    raise notice 'FAIL: PR supervisor added an activity';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS: non-HR supervisor cannot add activities';
  end;
end $$;

-- ---------------------------------------------------------------------------
-- Pharmacies: pharmacy supervisors (+ Super Admin) only
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', current_setting('dtl.ph_kom'), false);
with ins as (
  insert into pharmacies (branch_id, name)
  values (current_setting('dtl.b_kom')::uuid, 'صيدلية اختبار') returning 1
)
select pg_temp.expect((select count(*) from ins), 1, 'pharmacy supervisor adds a pharmacy');

select set_config('request.jwt.claim.sub', current_setting('dtl.hr_kom'), false);
do $$
begin
  begin
    insert into pharmacies (branch_id, name) values (current_setting('dtl.b_kom')::uuid, 'صيدلية HR');
    raise notice 'FAIL: HR added a pharmacy';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS: HR cannot add pharmacies';
  end;
end $$;

-- ---------------------------------------------------------------------------
-- Board members: Super Admin only, public can read
-- ---------------------------------------------------------------------------
do $$
begin
  begin
    insert into board_members (full_name) values ('عضو مجلس HR');
    raise notice 'FAIL: HR added a board member';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS: HR cannot add board members';
  end;
end $$;

select set_config('request.jwt.claim.sub', current_setting('dtl.super'), false);
with ins as (
  insert into board_members (full_name) values ('عضو مجلس تجريبي') returning 1
)
select pg_temp.expect((select count(*) from ins), 1, 'Super Admin adds a board member');

reset role;
set role anon;
select pg_temp.expect((select count(*) from activities where title = 'اختبار HR'), 1, 'anon reads public activities');

reset role;
rollback;
