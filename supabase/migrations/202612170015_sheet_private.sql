-- The activity sheet is internal HR notes: only HR supervisors (own branch)
-- and Super Admin can read it - not the member it describes.

drop policy "sheet read" on member_activity_sheet;
create policy "sheet read" on member_activity_sheet for select to authenticated
  using (
    is_super_admin()
    or exists (
      select 1 from profiles p
      where p.id = member_activity_sheet.profile_id and is_hr_supervisor_of(p.branch_id)
    )
  );
