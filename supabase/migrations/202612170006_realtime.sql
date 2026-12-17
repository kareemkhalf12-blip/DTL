-- Enable Supabase Realtime for the tables the UI keeps in sync.
-- Guarded: plain-Postgres test databases have no supabase_realtime publication.

do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    for t in select unnest(array[
      'activities', 'board_members', 'pharmacies', 'profiles',
      'feedback', 'projects', 'project_media', 'project_members'
    ])
    loop
      begin
        execute format('alter publication supabase_realtime add table %I', t);
      exception when duplicate_object then null;
      end;
    end loop;
  end if;
end $$;
