-- Shared "Support" (الدعم) list: supervisors open volunteering requests when
-- their committee has a shortage; members of the same branch approve/reject.

create type support_priority as enum ('normal', 'urgent');
create type support_status as enum ('open', 'fulfilled', 'closed', 'cancelled');
create type support_decision as enum ('approved', 'rejected');

-- The caller's branch (definer: profiles RLS must not decide this).
create or replace function public.my_branch_id() returns uuid
language sql stable security definer set search_path = public as $$
  select branch_id from profiles where id = auth.uid() and status = 'active'
$$;

create or replace function public.is_committee_supervisor_of(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.status = 'active'
      and p.role = 'supervisor' and p.committee_id = c
  )
$$;

create table support_requests (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade,
  committee_id uuid not null references committees(id) on delete cascade,
  title text not null,
  details text not null,
  needed int not null default 1 check (needed > 0),
  deadline date,
  priority support_priority not null default 'normal',
  status support_status not null default 'open',
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by uuid references profiles(id) on delete set null
);

create table support_responses (
  request_id uuid not null references support_requests(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade default auth.uid(),
  decision support_decision not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (request_id, profile_id)
);

-- Simple per-user notifications (new request, response, fulfilled, cancelled).
create table notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table support_requests enable row level security;
alter table support_responses enable row level security;
alter table notifications enable row level security;

-- Requests: shared inside a branch; HR and Super Admin see every branch.
create policy "support requests read" on support_requests for select to authenticated
  using (is_super_admin() or is_hr_supervisor() or branch_id = my_branch_id());
create policy "support requests insert" on support_requests for insert to authenticated
  with check (
    created_by = auth.uid()
    and (is_super_admin() or (
      is_committee_supervisor_of(committee_id)
      and branch_id = my_branch_id()
      and exists (select 1 from committees c where c.id = committee_id and c.branch_id = branch_id)
    ))
  );
create policy "support requests update" on support_requests for update to authenticated
  using (is_super_admin() or is_hr_supervisor() or is_committee_supervisor_of(committee_id))
  with check (is_super_admin() or is_hr_supervisor() or is_committee_supervisor_of(committee_id));

-- Responses: own row, supervisors of the requesting committee, HR, Super Admin.
create policy "support responses read" on support_responses for select to authenticated
  using (
    profile_id = auth.uid()
    or is_super_admin() or is_hr_supervisor()
    or exists (select 1 from support_requests r where r.id = request_id and is_committee_supervisor_of(r.committee_id))
    or exists (select 1 from support_requests r where r.id = request_id and r.branch_id = my_branch_id())
  );
create policy "support responses insert" on support_responses for insert to authenticated
  with check (
    profile_id = auth.uid()
    and exists (
      select 1 from support_requests r
      where r.id = request_id
        and r.branch_id = my_branch_id()
        and r.status = 'open'
        and (r.deadline is null or r.deadline >= current_date)
        and exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'member')
    )
  );
create policy "support responses update" on support_responses for update to authenticated
  using (
    profile_id = auth.uid()
    and exists (select 1 from support_requests r where r.id = request_id and r.status = 'open'
      and (r.deadline is null or r.deadline >= current_date))
  )
  with check (profile_id = auth.uid());

-- Notifications: only the owner reads / marks them.
create policy "notifications read" on notifications for select to authenticated
  using (profile_id = auth.uid());
create policy "notifications update" on notifications for update to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

grant select, insert, update on support_requests to authenticated;
grant select, insert, update on support_responses to authenticated;
grant select, update on notifications to authenticated;
create index support_requests_branch_idx on support_requests (branch_id);
create index support_requests_committee_idx on support_requests (committee_id);
create index support_responses_profile_idx on support_responses (profile_id);
create index notifications_profile_idx on notifications (profile_id);

-- Keep the branch in sync with the committee and stamp who closed a request.
create or replace function public.support_request_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_branch uuid;
begin
  select branch_id into v_branch from committees where id = new.committee_id;
  if v_branch is null then raise exception 'اللجنة غير موجودة'; end if;
  new.branch_id := v_branch;
  if tg_op = 'UPDATE' and new.status in ('fulfilled', 'closed', 'cancelled') and old.status = 'open' then
    new.closed_at := now();
    new.closed_by := auth.uid();
  end if;
  return new;
end $$;

create trigger support_request_guard before insert or update on support_requests
  for each row execute function public.support_request_guard();

-- On a response: log it, notify the requesting supervisor, and auto-fulfil.
create or replace function public.support_response_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r support_requests;
  approved int;
  actor_name text;
begin
  select * into r from support_requests where id = new.request_id;
  select full_name into actor_name from profiles where id = new.profile_id;

  insert into audit_log (actor_id, action, entity, entity_id)
  values (new.profile_id, new.decision, 'support_response', new.request_id);

  if r.created_by is not null then
    insert into notifications (profile_id, title, body, link)
    values (r.created_by,
      case when new.decision = 'approved' then 'موافقة على طلب دعم' else 'رفض طلب دعم' end,
      coalesce(actor_name, 'عضو') || ' - ' || r.title,
      'support');
  end if;

  select count(*) into approved from support_responses
    where request_id = new.request_id and decision = 'approved';
  if approved >= r.needed and r.status = 'open' then
    update support_requests set status = 'fulfilled' where id = r.id;
    if r.created_by is not null then
      insert into notifications (profile_id, title, body, link)
      values (r.created_by, 'تم توفير العدد المطلوب', r.title, 'support');
    end if;
  end if;
  return new;
end $$;

create trigger support_response_after after insert or update on support_responses
  for each row execute function public.support_response_after();

create or replace function public.support_response_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger support_response_touch before update on support_responses
  for each row execute function public.support_response_touch();

-- New requests notify the branch's members.
create or replace function public.support_request_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'open' then
    insert into notifications (profile_id, title, body, link)
    select p.id,
      case when new.priority = 'urgent' then 'طلب دعم عاجل' else 'طلب دعم جديد' end,
      new.title, 'support'
    from profiles p
    where p.branch_id = new.branch_id and p.status = 'active' and p.role = 'member';
  elsif new.status = 'cancelled' then
    insert into notifications (profile_id, title, body, link)
    select distinct sr.profile_id, 'تم إلغاء طلب دعم', new.title, 'support'
    from support_responses sr where sr.request_id = new.id;
  end if;
  return new;
end $$;

create trigger support_request_notify after insert or update of status on support_requests
  for each row execute function public.support_request_notify();

-- Log request creation and closure.
create or replace function public.support_request_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into audit_log (actor_id, action, entity, entity_id)
    values (auth.uid(), 'create', 'support_request', new.id);
  elsif new.status <> old.status then
    insert into audit_log (actor_id, action, entity, entity_id)
    values (auth.uid(), new.status::text, 'support_request', new.id);
  end if;
  return new;
end $$;

create trigger support_request_audit after insert or update on support_requests
  for each row execute function public.support_request_audit();

-- Who hasn't answered yet: only the requesting committee's supervisor, HR or
-- Super Admin may ask (the roster is never exposed to members).
create or replace function public.support_pending_members(p_request uuid)
returns table (id uuid, full_name text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name
  from profiles p
  join support_requests r on r.id = p_request
  where p.branch_id = r.branch_id and p.status = 'active' and p.role = 'member'
    and (is_super_admin() or is_hr_supervisor() or is_committee_supervisor_of(r.committee_id))
    and not exists (
      select 1 from support_responses sr
      where sr.request_id = p_request and sr.profile_id = p.id
    )
  order by p.full_name
$$;
revoke execute on function public.support_pending_members(uuid) from anon;
