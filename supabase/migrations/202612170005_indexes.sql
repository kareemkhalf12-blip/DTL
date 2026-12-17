-- Indexes for every foreign key column (joins, RLS helper lookups, cascades).

create index if not exists profiles_branch_id_idx on profiles (branch_id);
create index if not exists profiles_committee_id_idx on profiles (committee_id);
create index if not exists profiles_status_idx on profiles (status);

create index if not exists activities_branch_id_idx on activities (branch_id);
create index if not exists activities_created_by_idx on activities (created_by);
create index if not exists activities_category_idx on activities (category);

create index if not exists pharmacies_branch_id_idx on pharmacies (branch_id);
create index if not exists pharmacies_created_by_idx on pharmacies (created_by);

create index if not exists board_members_created_by_idx on board_members (created_by);
create index if not exists board_members_year_idx on board_members (year);

create index if not exists member_titles_title_id_idx on member_titles (title_id);

create index if not exists projects_created_by_idx on projects (created_by);
create index if not exists project_media_project_id_idx on project_media (project_id);
create index if not exists project_members_profile_id_idx on project_members (profile_id);

create index if not exists feedback_profile_id_idx on feedback (profile_id);
create index if not exists feedback_created_at_idx on feedback (created_at);
