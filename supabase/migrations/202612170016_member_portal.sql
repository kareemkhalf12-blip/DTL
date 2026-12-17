-- HR member portal: avatar, convoy assignments with roles, member documents,
-- notes with supervisor replies, messages and the audit log.

alter table profiles add column avatar_url text;

-- 1) Convoy (activity) members with their role ---------------------------------
create table activity_members (
  activity_id uuid not null references activities(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  role_title text,
  primary key (activity_id, profile_id)
);

alter table activity_members enable row level security;
create policy "activity members read" on activity_members for select to authenticated
  using (profile_id = auth.uid() or is_super_admin() or is_hr_supervisor());
create policy "activity members write" on activity_members for all to authenticated
  using (is_super_admin() or is_hr_supervisor())
  with check (is_super_admin() or is_hr_supervisor());
grant select, insert, update, delete on activity_members to authenticated;
create index activity_members_profile_id_idx on activity_members (profile_id);

-- 2) Member documents ----------------------------------------------------------
create table member_documents (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  title text not null,
  note text,
  url text not null,
  file_type text,
  status text not null default 'sent' check (status in ('sent', 'seen')),
  reviewed_by uuid references profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table member_documents enable row level security;
create policy "documents insert" on member_documents for insert to authenticated
  with check (profile_id = auth.uid());
create policy "documents read" on member_documents for select to authenticated
  using (profile_id = auth.uid() or is_super_admin() or exists (
    select 1 from profiles p where p.id = member_documents.profile_id and is_hr_supervisor_of(p.branch_id)
  ));
create policy "documents review" on member_documents for update to authenticated
  using (is_super_admin() or exists (
    select 1 from profiles p where p.id = member_documents.profile_id and is_hr_supervisor_of(p.branch_id)
  ))
  with check (is_super_admin() or exists (
    select 1 from profiles p where p.id = member_documents.profile_id and is_hr_supervisor_of(p.branch_id)
  ));
create policy "documents delete" on member_documents for delete to authenticated
  using (
    (profile_id = auth.uid() and status = 'sent')
    or is_super_admin()
    or exists (select 1 from profiles p where p.id = member_documents.profile_id and is_hr_supervisor_of(p.branch_id))
  );
grant select, insert, update, delete on member_documents to authenticated;
create index member_documents_profile_id_idx on member_documents (profile_id);

-- 3) Notes and replies ---------------------------------------------------------
create table member_notes (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  subject text not null,
  body text not null,
  attachment_url text,
  status text not null default 'sent' check (status in ('sent', 'replied')),
  created_at timestamptz not null default now()
);

alter table member_notes enable row level security;
create policy "notes insert" on member_notes for insert to authenticated
  with check (profile_id = auth.uid());
create policy "notes read" on member_notes for select to authenticated
  using (profile_id = auth.uid() or is_super_admin() or exists (
    select 1 from profiles p where p.id = member_notes.profile_id and is_hr_supervisor_of(p.branch_id)
  ));
grant select, insert on member_notes to authenticated;

create table note_replies (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references member_notes(id) on delete cascade,
  author_id uuid references profiles(id) on delete set null default auth.uid(),
  body text not null,
  created_at timestamptz not null default now()
);

alter table note_replies enable row level security;
create policy "replies insert" on note_replies for insert to authenticated
  with check (
    is_super_admin() or exists (
      select 1 from member_notes n join profiles p on p.id = n.profile_id
      where n.id = note_id and is_hr_supervisor_of(p.branch_id)
    )
  );
create policy "replies read" on note_replies for select to authenticated
  using (
    is_super_admin()
    or exists (select 1 from member_notes n where n.id = note_id and n.profile_id = auth.uid())
    or exists (
      select 1 from member_notes n join profiles p on p.id = n.profile_id
      where n.id = note_id and is_hr_supervisor_of(p.branch_id)
    )
  );
grant select, insert on note_replies to authenticated;
create index note_replies_note_id_idx on note_replies (note_id);

-- mark the note as replied (definer: independent of the caller's RLS)
create or replace function public.mark_note_replied() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update member_notes set status = 'replied' where id = new.note_id and status <> 'replied';
  return new;
end $$;

create trigger on_note_reply after insert on note_replies
  for each row execute function public.mark_note_replied();

-- 4) Messages between a member and a supervisor of the same branch ------------
create table messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  receiver_id uuid not null references profiles(id) on delete cascade,
  body text,
  attachment_url text,
  image_url text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- definer helper: the caller cannot see the other party's profile row under RLS
create or replace function public.can_message(p_other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles a, profiles b
    where a.id = auth.uid() and b.id = p_other
      and a.branch_id = b.branch_id
      and a.status = 'active' and b.status = 'active'
      and ((a.role = 'member' and b.role = 'supervisor') or (a.role = 'supervisor' and b.role = 'member'))
  )
$$;

alter table messages enable row level security;
create policy "messages insert" on messages for insert to authenticated
  with check (sender_id = auth.uid() and can_message(receiver_id));
create policy "messages read" on messages for select to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid() or is_super_admin());
create policy "messages mark read" on messages for update to authenticated
  using (receiver_id = auth.uid())
  with check (receiver_id = auth.uid());
grant select, insert, update on messages to authenticated;
create index messages_sender_idx on messages (sender_id);
create index messages_receiver_idx on messages (receiver_id);

-- Who a user may chat with: members <-> supervisors of their own branch.
create or replace function public.message_contacts() returns table (id uuid, full_name text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name
  from profiles p join profiles me on me.id = auth.uid()
  where p.branch_id = me.branch_id and p.status = 'active'
    and ((me.role = 'member' and p.role = 'supervisor')
      or (me.role = 'supervisor' and p.role = 'member'))
  order by p.full_name
$$;
revoke execute on function public.message_contacts() from anon;

-- 5) Audit log -----------------------------------------------------------------
create table audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id) on delete set null default auth.uid(),
  action text not null,
  entity text not null,
  entity_id uuid,
  meta jsonb,
  created_at timestamptz not null default now()
);

alter table audit_log enable row level security;
create policy "audit insert" on audit_log for insert to authenticated
  with check (actor_id = auth.uid());
create policy "audit read" on audit_log for select to authenticated
  using (is_super_admin());
grant select, insert on audit_log to authenticated;
create index audit_log_created_at_idx on audit_log (created_at);

-- 6) Storage: member files under member-files/<profile_id>/, 20MB, any type ---
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    execute $sql$update storage.buckets set file_size_limit = 20971520, allowed_mime_types = null where id = 'media'$sql$;
    execute $sql$create policy "member files insert" on storage.objects for insert to authenticated
      with check (bucket_id = 'media' and name like 'member-files/%' and public.is_hr_member())$sql$;
    execute $sql$create policy "member files read" on storage.objects for select to authenticated
      using (bucket_id = 'media' and name like 'member-files/%' and (
        public.is_super_admin() or public.is_hr_supervisor()
        or (storage.foldername(name))[2] = auth.uid()::text
      ))$sql$;
    execute $sql$create policy "member files delete" on storage.objects for delete to authenticated
      using (bucket_id = 'media' and name like 'member-files/%' and (
        public.is_super_admin() or public.is_hr_supervisor()
        or (storage.foldername(name))[2] = auth.uid()::text
      ))$sql$;

    -- attachments/images sent inside messages (not public: authenticated only)
    execute $sql$create policy "message files insert" on storage.objects for insert to authenticated
      with check (bucket_id = 'media' and name like 'messages/%'
        and (storage.foldername(name))[2] = auth.uid()::text)$sql$;
    execute $sql$create policy "message files read" on storage.objects for select to authenticated
      using (bucket_id = 'media' and name like 'messages/%')$sql$;
  end if;
end $$;
