# Super Admin Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the Super Admin management area: overview KPIs, quick access to every committee, team projects (photos/videos, per-member roles), feedback/complaints, departments & titles, members directory with membership status, and the annual board of directors.

**Architecture:** Same static Arabic RTL frontend + Supabase Postgres with RLS. New tables and one storage bucket; every write rule lives in the database. A new `admin.html` page hosts the Super Admin tabs; HR supervisors read feedback from the existing dashboard. Pure render/label helpers are unit-tested; policies are tested on real Postgres via PGlite.

**Tech Stack:** HTML/CSS/ES modules, Supabase JS v2 (CDN), Supabase Storage, Node 24 `node:test`, PGlite.

**Spec:** This plan, "Design Context" below (approved in conversation 2026-12-17).

## Global Constraints

- Arabic RTL UI, Cairo font, existing design system (`assets/css/style.css`).
- All permissions enforced server-side (RLS + guard trigger); the UI only mirrors them.
- Never invent committee-internal permissions. Only these are in scope: Super Admin manages the new modules; HR supervisors read feedback of members in their own branch; members submit feedback for themselves.
- Super Admin has unrestricted access to every committee and branch (already enforced by `is_super_admin()`).
- A doctor belongs to one committee. Titles are separate from committees and a member can hold several.
- Branches: كوم حمادة (main), دمنهور. Committees per branch: HR, PR, FR, OC, MB, Marketing, PC + separate فريق الصيدلة (not PC).
- Media: Supabase Storage bucket `media` (public read, Super Admin upload) **and** external URL fields. Free-tier storage is ~1GB; a bigger bucket is a hosting/billing decision (the storage layer stays S3-compatible).
- Membership status values: `active` (نشط), `volunteer` (متطوع), `suspended` (موقوف), `alumni` (منتهي).
- No build step. No new npm runtime dependencies. Tests: `node --test`.
- Git at `C:\Program Files\Git\cmd\git.exe` (not on PATH). One commit per task on branch `super-admin-management`.

## Review Focus

1. A member cannot read other members' feedback or the feedback list (only their own view has none - they only submit).
2. An HR supervisor reads only feedback from members of their own branch.
3. A member or supervisor cannot change `membership_status`, their titles, or anyone's titles even by direct API call (guard trigger + RLS).
4. Anonymous users cannot insert feedback; a supervisor cannot insert feedback (members only); `profile_id` is always the caller.
5. Non-Super-Admin writes to `projects`, `project_media`, `project_members`, `titles`, `member_titles` are rejected.
6. Storage uploads to `media` are restricted to Super Admin (policy checked in SQL, not PGlite).
7. Titles, project titles, feedback messages and member names are escaped wherever rendered (XSS).
8. The home page shows only the latest annual board (year filtering).
9. KPI numbers come from real counts, not hardcoded values.

## Design Context (approved design)

- `admin.html`: tabs نظرة عامة / المشاريع / الآراء والشكاوى / الأقسام والمسميات / الأعضاء / مجلس الإدارة السنوي. Only Super Admin.
- Overview KPIs: إجمالي الأعضاء = profiles count; إجمالي البروجيكتات أو القوافل = projects + activities category 'قوافل'; إجمالي الإنجازات = activities count; المتطوعين النشطين = active accounts with membership active/volunteer.
- Quick access: both branches, each with the 7 committees + فريق الصيدلة, linking to `committee.html?branch=&committee=`. A quick-link bar on committee pages jumps to the other committees and home.
- Team projects: platform-wide across both branches; members chosen when adding them, each with a role title.
- Drive section: deferred (not in this plan).
- Feedback: members submit (not anonymous); readable by HR supervisors (own branch) and Super Admin.
- Annual board: board members per year; home shows the latest year.

## File Structure

```
admin.html                              # Super Admin tabs
assets/js/admin.js                      # admin page controller + tabs
assets/js/admin/overview.js              # KPI cards + quick access
assets/js/admin/titles.js               # departments & titles tab
assets/js/admin/members.js              # members directory tab
assets/js/admin/projects.js             # projects tab (media + roles modal)
assets/js/admin/board.js                # annual board tab
assets/js/admin/feedback.js             # feedback list (admin + HR dashboard)
assets/js/member-feedback.js            # member submit form (dashboard)
assets/js/data/storage.js               # uploadMedia via Supabase Storage
assets/js/data/titles.js
assets/js/data/projects.js
assets/js/data/feedback.js
assets/js/data/board-members.js         # extended with year
assets/js/data/profiles.js              # extended: listAllProfiles with titles, setMembership, setTitles
assets/js/lib/labels.js                 # + membershipLabel
assets/js/lib/render.js                 # + renderKpiCards, renderProjectCard, renderFeedbackItem, renderMemberRow
supabase/migrations/202612170003_admin_management.sql
supabase/migrations/202612170004_storage.sql
tests/db/admin.test.mjs
tests/render.test.js                    # extended
tests/labels.test.js
```

---

### Task 1: Admin-management schema + guard

**Files:**
- Create: `supabase/migrations/202612170003_admin_management.sql`
- Modify: `tests/db/schema.test.mjs`

**Interfaces:**
- Produces: enum `membership_status`; `profiles.membership_status`; tables `titles(id, name, sort_order)`, `member_titles(profile_id, title_id)`, `projects(id, title, description, created_by)`, `project_media(id, project_id, kind, url)`, `project_members(project_id, profile_id, role_title)`, `feedback(id, profile_id, message, created_at)`; `board_members.year int`.

- [ ] **Step 1: Extend `tests/db/schema.test.mjs` (RED)**

```js
test('admin management tables exist', async () => {
  const db = await createTestDb();
  for (const t of ['titles', 'member_titles', 'projects', 'project_media', 'project_members', 'feedback']) {
    const { rows } = await db.query(`select to_regclass($1) as t`, [`public.${t}`]);
    assert.ok(rows[0].t, t);
  }
  const { rows } = await db.query(`select column_name from information_schema.columns
    where table_name = 'profiles' and column_name = 'membership_status'`);
  assert.equal(rows.length, 1);
  const board = await db.query(`select column_name from information_schema.columns where table_name='board_members' and column_name='year'`);
  assert.equal(board.rows.length, 1);
});
```

- [ ] **Step 2: Run** `node --test tests/db/schema.test.mjs` - Expected: FAIL (`titles` missing).

- [ ] **Step 3: Write the migration**

```sql
create type membership_status as enum ('active', 'volunteer', 'suspended', 'alumni');
alter table profiles add column membership_status membership_status not null default 'active';

create table titles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table member_titles (
  profile_id uuid not null references profiles(id) on delete cascade,
  title_id uuid not null references titles(id) on delete cascade,
  primary key (profile_id, title_id)
);

create table projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table project_media (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  kind text not null check (kind in ('image', 'video')),
  url text not null,
  created_at timestamptz not null default now()
);

create table project_members (
  project_id uuid not null references projects(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  role_title text,
  primary key (project_id, profile_id)
);

create table feedback (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);

alter table board_members add column year int;
```

  Also extend the existing guard trigger (same migration, `create or replace`):
  `guard_profile_update` must raise `'غير مسموح بتغيير الدور أو الفرع أو اللجنة أو العضوية'` when `new.membership_status <> old.membership_status` and the caller is not Super Admin.

- [ ] **Step 4: Run** `node --test tests/db/schema.test.mjs` - Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: admin management schema"
```

### Task 2: RLS for the new tables + storage bucket

**Files:**
- Create: `supabase/migrations/202612170004_storage.sql`, `tests/db/admin.test.mjs`
- Modify: `supabase/migrations/202612170003_admin_management.sql` (policies appended), `SETUP.md`

**Interfaces:**
- Produces: storage bucket `media` + policies; helper `public.is_active_member()` used by the feedback insert policy.

- [ ] **Step 1: Write `tests/db/admin.test.mjs` (RED)** - setup copied from `rls.test.mjs` (same `setup()` helper) plus one title created by the Super Admin. Tests:

```js
test('members cannot manage titles or their own titles', async () => {
  const { db, memberA, superAdmin } = await setup();
  await actAs(db, memberA);
  await assert.rejects(db.query(`insert into titles (name) values ('رئيس')`), /row-level security/);
  await assert.rejects(db.query(`insert into member_titles (profile_id, title_id) values ($1, $2)`, [memberA, titleId]), /row-level security/);
});

test('membership_status can only be changed by super admin', async () => {
  const { db, memberA, hrA, superAdmin } = await setup();
  await actAs(db, memberA);
  await assert.rejects(db.query(`update profiles set membership_status='suspended' where id=$1`, [memberA]), /غير مسموح/);
  await actAs(db, hrA);
  await assert.rejects(db.query(`update profiles set membership_status='suspended' where id=$1`, [memberA]), /غير مسموح/);
  await actAs(db, superAdmin);
  const res = await db.query(`update profiles set membership_status='suspended' where id=$1 returning id`, [memberA]);
  assert.equal(res.rows.length, 1);
});

test('feedback: members insert their own only; HR reads own branch; others nothing', async () => {
  const { db, memberA, hrA, hrB, prA } = await setup();
  await actAsAnon(db);
  await assert.rejects(db.query(`insert into feedback (message) values ('anon')`), /row-level security/);
  await actAs(db, hrA);
  await assert.rejects(db.query(`insert into feedback (message) values ('hr')`), /row-level security/);
  await actAs(db, memberA);
  const ins = await db.query(`insert into feedback (message) values ('شكوى') returning profile_id`);
  assert.equal(ins.rows[0].profile_id, memberA);
  await assert.rejects(db.query(`insert into feedback (profile_id, message) values ($1, 'fake')`, [hrA]), /row-level security/);
  await actAs(db, prA);
  assert.equal((await db.query('select id from feedback')).rows.length, 0);
  await actAs(db, hrA);
  assert.equal((await db.query('select id from feedback')).rows.length, 1);
  await actAs(db, hrB);
  assert.equal((await db.query('select id from feedback')).rows.length, 0);
});

test('projects and media are super admin only', async () => {
  const { db, superAdmin, hrA } = await setup();
  await actAs(db, hrA);
  await assert.rejects(db.query(`insert into projects (title) values ('مشروع')`), /row-level security/);
  await actAs(db, superAdmin);
  const p = await db.query(`insert into projects (title) values ('مشروع') returning id`);
  await db.query(`insert into project_media (project_id, kind, url) values ($1,'image','https://x/y.jpg')`, [p.rows[0].id]);
  await db.query(`insert into project_members (project_id, profile_id, role_title) values ($1,$2,'قائد')`, [p.rows[0].id, hrA]);
});
```

- [ ] **Step 2: Run** `node --test tests/db/admin.test.mjs` - Expected: FAIL (permission denied / policies missing).

- [ ] **Step 3: Append policies to `202612170003_admin_management.sql`**

| table | select | insert/update/delete |
|---|---|---|
| titles | authenticated | super admin |
| member_titles | authenticated | super admin |
| projects, project_media, project_members | authenticated | super admin |
| feedback | super admin OR `is_hr_supervisor_of(author.branch_id)` | insert: `profile_id = auth.uid()` AND `is_active_member()`; delete: super admin |

  Plus grants: `grant select on titles, member_titles, projects, project_media, project_members to authenticated;` and `grant insert on feedback to authenticated;` (`select` on feedback comes from the policy grant above; grant select too).
  Helper:
```sql
create or replace function public.is_active_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'member' and status = 'active')
$$;
```
  Feedback select policy:
```sql
using (
  is_super_admin()
  or exists (
    select 1 from profiles p
    where p.id = feedback.profile_id and is_hr_supervisor_of(p.branch_id)
  )
)
```

- [ ] **Step 4: Run** `node --test tests/db/admin.test.mjs` - Expected: PASS.

- [ ] **Step 5: Write `202612170004_storage.sql`** (guarded so PGlite skips it: `do $$ begin if exists (select 1 from pg_namespace where nspname='storage') then execute '...'; end if; end $$;`)

```sql
-- bucket: media (public read, super admin writes)
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;
-- policies on storage.objects: select = public; insert/update/delete = is_super_admin()
```
  Update `SETUP.md`: project photos/videos/board images upload to `media` (free tier ~1GB), external URLs are also supported for bigger videos; a larger bucket is a hosting/billing decision.

- [ ] **Step 6: Commit** `feat: rls and storage for admin management`

### Task 2b? (folded into Task 2)

### Task 3: Labels, renderers and data adapters

**Files:**
- Modify: `assets/js/lib/labels.js`, `assets/js/lib/render.js`, `tests/render.test.js`
- Create: `tests/labels.test.js`, `assets/js/data/titles.js`, `assets/js/data/projects.js`, `assets/js/data/feedback.js`, `assets/js/data/storage.js`
- Modify: `assets/js/data/profiles.js`, `assets/js/data/board-members.js`

**Interfaces:**
- Produces: `membershipLabel(status)`; `renderKpiCards(stats)`, `renderProjectCard(project)`, `renderFeedbackItem(item)`, `renderMemberRow(member)`; data functions `listTitles/createTitle/updateTitle/deleteTitle`, `listProjects/createProject/updateProject/deleteProject`, `addProjectMedia/removeProjectMedia`, `addProjectMember/updateProjectRole/removeProjectMember`, `listFeedback/insertFeedback`, `uploadMedia(file, path)`, `listAllProfilesWithTitles()`, `setMembershipStatus(id, status)`, `setMemberTitles(profileId, titleIds)`, `listBoardMembersByYear/latestBoardYear`.

- [ ] **Step 1: Write failing tests**

```js
// tests/labels.test.js
test('membership labels', () => {
  assert.equal(membershipLabel('active'), 'نشط');
  assert.equal(membershipLabel('volunteer'), 'متطوع');
  assert.equal(membershipLabel('suspended'), 'موقوف');
  assert.equal(membershipLabel('alumni'), 'منتهي');
  assert.equal(membershipLabel('weird'), 'weird');
});

// tests/render.test.js (append)
test('kpi cards escape and show counts', () => {
  const html = renderKpiCards({ members: 10, projects: 3, achievements: 7, volunteers: 5 });
  assert.match(html, /إجمالي الأعضاء/);
  assert.match(html, /10/);
});
test('project card escapes title', () => {
  const html = renderProjectCard({ id: 'p1', title: '<b>مشروع</b>', description: null, project_media: [], project_members: [] });
  assert.ok(!html.includes('<b>مشروع</b>'));
});
test('feedback item escapes message', () => {
  const html = renderFeedbackItem({ message: '<script>x</script>', profiles: { full_name: '<i>اسم</i>' } });
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<i>اسم</i>'));
});
```

- [ ] **Step 2: Run** `node --test tests/labels.test.js tests/render.test.js` - Expected: FAIL (exports missing).

- [ ] **Step 3: Implement** the label `membershipLabel` (map above, fallback to the raw value) and the four renderers with `escapeHtml` on every value. `renderKpiCards` shows the four Arabic labels: إجمالي الأعضاء / إجمالي البروجيكتات أو القوافل / إجمالي الإنجازات / المتطوعين النشطين.

- [ ] **Step 4: Run** - Expected: PASS.

- [ ] **Step 5: Implement the data adapters** (thin Supabase calls, same pattern as `data/activities.js`). `listAllProfilesWithTitles` selects `profiles` with `branches(name), committees(code), member_titles(titles(name))`. `setMemberTitles` deletes the profile's rows and inserts the selected ids. `uploadMedia(file, path)` uses `supabase.storage.from('media').upload(path, file, { upsert: true })` then `getPublicUrl`. `latestBoardYear(rows)` returns the max `year` (null when empty) as a pure helper used by the home page.

- [ ] **Step 6: Run** `node --check` on each new file - Expected: no output.

- [ ] **Step 7: Commit** `feat: admin labels, renderers and data adapters`

### Task 4: Admin page shell, overview KPIs and quick access

**Files:**
- Create: `admin.html`, `assets/js/admin.js`, `assets/js/admin/overview.js`
- Modify: `assets/css/style.css` (tabs, KPI grid), `assets/js/manage` nav links in `dashboard.html`/`home-page.html`? No - only add the الإدارة link in dashboard nav.

**Interfaces:**
- Produces: `admin.html` guarded by `isSuperAdmin(profile)` (others redirected to `dashboard.html`); tabs `#tab-overview`, `#tab-projects`, `#tab-feedback`, `#tab-titles`, `#tab-members`, `#tab-board`; `renderOverview(profile)`.

- [ ] **Step 1: Build `admin.html`** - same nav pattern, a `.tab-bar` with the six Arabic tab buttons, one container per tab, `<script type="module" src="assets/js/admin.js">`.
- [ ] **Step 2: `admin.js`** - session check; `getOwnProfile()`; if `!isSuperAdmin` redirect; render the profile name; tab switching (hash-based `#projects` etc.); load each tab module on first open.
- [ ] **Step 3: `overview.js`** - run four count queries in parallel (`select('*', { count: 'exact', head: true })` on profiles / projects / activities / profiles with filters) and render via `renderKpiCards`; then the quick-access grid: for each branch (ordered by `is_main`) the 7 committees + فريق الصيدلة using `renderCommitteeCard`.
- [ ] **Step 4: Verify in browser** - open `admin.html`: without Supabase it shows the "not connected" notice; console has no errors.
- [ ] **Step 5: Commit** `feat: admin page shell with overview and quick access`

### Task 5: Departments & titles tab

**Files:**
- Create: `assets/js/admin/titles.js`
- Modify: `admin.html` (tab container)

- [ ] **Step 1:** The tab shows the two branches' committees read-only (الأقسام: 7 + فريق الصيدلة per branch) and a titles table with add/edit/delete (`#title-form`, name + sort order).
- [ ] **Step 2:** Deleting a title removes its `member_titles` rows (FK cascade) after `window.confirm`.
- [ ] **Step 3: Verify** - `node --check assets/js/admin/titles.js`; browser console clean.
- [ ] **Step 4: Commit** `feat: departments and titles management`

### Task 6: Members directory and membership

**Files:**
- Create: `assets/js/admin/members.js`
- Modify: `admin.html`

- [ ] **Step 1:** Table of all profiles: الاسم، الفرع، اللجنة، العضوية (select with the four values → `setMembershipStatus`), المسميات (multi-select + `حفظ` → `setMemberTitles`), الحالة.
- [ ] **Step 2:** Search input filtering by name (client-side over the loaded rows).
- [ ] **Step 3: Verify** - `node --check`; browser console clean. Server rules already tested (`admin.test.mjs`).
- [ ] **Step 4: Commit** `feat: members directory and membership management`

### Task 7: Team projects

**Files:**
- Create: `assets/js/admin/projects.js`
- Modify: `admin.html`

- [ ] **Step 1:** Projects list (cards via `renderProjectCard`) + form (العنوان، الوصف) + edit/delete.
- [ ] **Step 2:** Per project: media manager (upload image/video to Storage or paste an external URL; `kind` = image/video; list with delete).
- [ ] **Step 3:** Members modal (`<dialog>`): list of `project_members` with editable `role_title`, add member via a select of all profiles (both branches - `listAllProfilesWithTitles`), remove member.
- [ ] **Step 4: Verify** - `node --check`; browser console clean; RLS rules covered by `admin.test.mjs`.
- [ ] **Step 5: Commit** `feat: team projects with media and member roles`

### Task 8: Feedback & complaints

**Files:**
- Create: `assets/js/member-feedback.js`, `assets/js/admin/feedback.js`
- Modify: `dashboard.html`, `dashboard.js` (member form + HR list), `admin.html`, `admin.js`

- [ ] **Step 1:** Member dashboard panel (only `role === 'member'` and approved): textarea + `إرسال الرأي/الشكوى` → `insertFeedback(message)`; success `تم الإرسال`.
- [ ] **Step 2:** HR supervisor dashboard panel (`canApproveMembers(profile)`): list of `renderFeedbackItem` for the branch, newest first, empty state `لا توجد آراء أو شكاوى`.
- [ ] **Step 3:** Super Admin tab: the same list for all branches with the branch name.
- [ ] **Step 4: Verify** - `node --check`; browser console clean; `admin.test.mjs` covers who reads what.
- [ ] **Step 5: Commit** `feat: feedback and complaints`

### Task 9: Annual board of directors

**Files:**
- Create: `assets/js/admin/board.js`
- Modify: `admin.html`, `assets/js/home.js`, `assets/js/data/board-members.js`

- [ ] **Step 1:** Tab: year input/select (existing years + جديد), board members filtered by year, CRUD form (الاسم، المنصب، رابط/رفع الصورة، الترتيب).
- [ ] **Step 2:** Home page: `listBoardMembers()` returns all; `latestBoardYear(rows)` picks the max year; display only that year's members (rows without a year count as the fallback when no year exists).
- [ ] **Step 3: Verify** - `node --check`; home page still renders the section.
- [ ] **Step 4: Commit** `feat: annual board of directors`

### Task 10: Quick-link bar, responsive polish and end-to-end verification

**Files:**
- Modify: `committee.html`, `assets/js/committee.js`, `assets/css/style.css`

- [ ] **Step 1:** On the committee page add a `.quick-links` bar: `الرئيسية` (home), `لجان الفريق`, `لوحة التحكم`, `الإدارة` (Super Admin only), and a chip for each of the branch's 7 committees + فريق الصيدلة (excluding the current one).
- [ ] **Step 2:** Mobile pass: the tab bar scrolls horizontally, KPI grid = 1 column, tables stay in `.table-wrap`, the dialog is full width under 700px.
- [ ] **Step 3:** Run `node --test` - Expected: all tests PASS.
- [ ] **Step 4:** Open every page in the browser and check the console - Expected: no errors.
- [ ] **Step 5: Final review** - dispatch a fresh reviewer over the branch (same flow as the previous plan) and fix Critical/Important findings.
- [ ] **Step 6: Commit** `feat: quick links and responsive polish`
