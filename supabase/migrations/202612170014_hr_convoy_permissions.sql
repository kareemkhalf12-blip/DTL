-- HR supervisors manage convoys/awareness campaigns across both branches,
-- exactly like the Super Admin (user decision 2026-12-18).

drop policy "activities insert" on activities;
create policy "activities insert" on activities for insert to authenticated
  with check (created_by = auth.uid() and (is_super_admin() or is_hr_supervisor()));

drop policy "activities update" on activities;
create policy "activities update" on activities for update to authenticated
  using (is_super_admin() or is_hr_supervisor())
  with check (is_super_admin() or is_hr_supervisor());

drop policy "activities delete" on activities;
create policy "activities delete" on activities for delete to authenticated
  using (is_super_admin() or is_hr_supervisor());

drop policy "activity media insert" on activity_media;
create policy "activity media insert" on activity_media for insert to authenticated
  with check (is_super_admin() or is_hr_supervisor());

drop policy "activity media update" on activity_media;
create policy "activity media update" on activity_media for update to authenticated
  using (is_super_admin() or is_hr_supervisor())
  with check (is_super_admin() or is_hr_supervisor());

drop policy "activity media delete" on activity_media;
create policy "activity media delete" on activity_media for delete to authenticated
  using (is_super_admin() or is_hr_supervisor());
