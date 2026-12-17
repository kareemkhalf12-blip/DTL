# DTL Platform Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the static DTL landing page into a platform: public content sections (activities gallery, board members, pharmacies showcase) plus a separate "لجان الفريق" area with branch/committee scoped accounts, registration and approval flows.

**Architecture:** Keep the existing static Arabic RTL site (plain HTML/CSS/ES modules, no build step) and put Supabase behind it (Auth + Postgres + Row Level Security). Every permission is enforced in the database (RLS policies + a guard trigger on `profiles`); the frontend only renders what the database already allows. Public registration writes into `auth.users` metadata and a database trigger creates a `pending` profile with a role capped at `member`/`supervisor` - the client can never grant itself a role.

**Tech Stack:** HTML/CSS/ES modules (browser), Supabase JS v2 (CDN), Supabase Postgres (Auth, RLS), Node 24 + `node:test` for unit tests, `@electric-sql/pglite` for real-Postgres database/RLS tests without Docker.

**Spec:** This plan, "Design Context" below (approved by the user in conversation, 2026-12-17).

## Global Constraints

- UI is Arabic, `dir="rtl"`, font Cairo. Keep the existing look: blue radial background `#0992d2 → #012f54`, orange gradient `#ff692d → #db4306`.
- Keep these labels exactly: **معرض الأنشطة والفعاليات**، **أعضاء المجلس**، **معرض الصيدليات**، **لجان الفريق**، **كوم حمادة**، **دمنهور**. Committee codes are shown as-is: `HR, PR, FR, OC, MB, Marketing, PC`. The pharmacists team is **فريق الصيدلة** - a separate committee present in both branches, **not** `PC`.
- Never name an Arabic title for the committee codes and never invent committee-internal permissions: what members/supervisors can do inside a committee is **undecided** and must stay out of the code (only the explicitly stated permissions below exist).
- All permissions enforced server-side (RLS + guard trigger). Hiding a button is never the only control.
- Public registration can never grant supervisor/admin: role is capped by the database trigger, status always starts `pending`.
- Supervisor accounts stay `pending` until **Super Admin** approves. Member accounts stay `pending` until an **HR supervisor of the member's own branch** approves.
- A doctor belongs to exactly one committee (`profiles.committee_id` is a single column).
- Responsive on mobile (verify at 360px and 768px width).
- Environment: Windows, Node v24, `npm.cmd` works (`npm` PS1 script is blocked). Git is installed at `C:\Program Files\Git\cmd\git.exe` but is not on PATH - use the full path or prepend it in the command. No Docker, no Supabase CLI.
- Version control: `git init` in the project root at Task 1, then one commit per task once its steps pass, message naming the task (e.g. `feat: shared stylesheet and navigation`).
- No build step: browser code runs as-is from the static files.
- Images are external URLs (`image_url text`), matching how the current site hosts images (postimg/ibb). No Supabase Storage in this plan (YAGNI).

## Review Focus

Inputs/conditions the spec implies but no task's happy path exercises - each must get a test in the task that owns the code:

1. A visitor submitting registration with `requested_role: 'super_admin'` (or any tampered metadata) ends up as `member`/`supervisor`, `pending` - never admin.
2. An HR supervisor from branch A trying to approve/reject a member of branch B - zero rows updated.
3. An HR supervisor trying to change a member's role, branch or committee while approving - the guard trigger raises and nothing changes.
4. A pending user signing in - sees only the pending screen, no committee content.
5. A committee member reading another committee's profiles - no rows (not an error page: empty).
6. An activity created by an HR supervisor of branch A never shows as branch B's, and an HR supervisor cannot create one for branch B.
7. A non-HR supervisor (e.g. PR) trying to insert an activity - rejected.
8. A user-entered title like `<img src=x onerror=alert(1)>` rendered in any gallery/card - escaped as text, never executed.
9. A member of committee X cannot see committee Y's pharmacy/activity admin controls, and the server rejects the write even if they POST it directly.

## Design Context (approved design)

**Main platform (home page):**
- 1.1 معرض الأنشطة والفعاليات (إنجازات الأطباء) - includes القوافل and حملات التوعية. Content added by HR supervisors of both branches + Super Admin.
- 1.2 أعضاء المجلس - board members section; only Super Admin adds members.
- 1.3 معرض الصيدليات - pharmacies showcase on the home page, content managed by the pharmacists team (فريق الصيدلة).

**"لجان الفريق" (separate page):**
- Super Admin controls everything and sees all committees in all branches.
- Two branches: كوم حمادة (main) and دمنهور. Each branch has 7 committees: HR, PR, FR, OC, MB, Marketing, PC, plus the separate فريق الصيدلة.
- Each committee has member login and separate supervisor login; registration exists for both roles.
- فريق الصيدلة is a separate section; it controls the pharmacies showcase.
- A user accesses only their own branch and committee, except Super Admin.

**Registration/approval:** member → pending → HR supervisors of the same branch approve. Supervisor → pending → Super Admin approves.

**Roles:** `super_admin`, `supervisor`, `member`. Committee-internal capabilities: **TBD** - the dashboard for members/supervisors shows only their branch/committee identity and status for now.

## File Structure

```
home-page.html                     # existing landing page: shared CSS link, nav, 3 new public sections
site.html                          # existing member-discount page - left untouched
team-committees.html               # لجان الفريق overview (public)
committee.html                     # gated committee page (?branch=<slug>&committee=<code>)
login.html                         # login
register.html                      # registration (member/supervisor)
dashboard.html                     # role-based dashboard + approval queues + content admin
package.json                       # type: module, test script, pglite devDependency
assets/css/style.css               # shared design system (moved from home-page.html)
assets/js/config.js                # SUPABASE_URL / SUPABASE_ANON_KEY placeholders
assets/js/supabase-client.js        # client factory + isConfigured
assets/js/auth.js                  # session helpers for login page
assets/js/register.js               # registration page controller
assets/js/dashboard.js             # dashboard controller + panels
assets/js/home.js                  # public home sections loader
assets/js/team-committees.js       # overview page controller
assets/js/committee.js             # committee detail controller
assets/js/lib/escape.js            # escapeHtml
assets/js/lib/validation.js         # registration validation (pure)
assets/js/lib/permissions.js        # role helpers (pure)
assets/js/lib/render.js             # card renderers (pure, return escaped HTML)
assets/js/data/branches.js         # supabase queries: branches/committees
assets/js/data/profiles.js         # own profile, pending queues, status updates
assets/js/data/activities.js       # activities CRUD
assets/js/data/board-members.js    # board members CRUD
assets/js/data/pharmacies.js       # pharmacies CRUD
supabase/migrations/202612170001_schema.sql
supabase/migrations/202612170002_rls.sql
supabase/seed.sql
supabase/tests/rls_test.sql        # same assertions as tests/db for running in the SQL editor
tests/db/helpers.mjs               # PGlite harness (auth stubs, migrations, actAs)
tests/db/schema.test.mjs
tests/db/rls.test.mjs
tests/escape.test.js
tests/validation.test.js
tests/permissions.test.js
tests/render.test.js
SETUP.md                           # Supabase project setup, keys, migrations, first super admin
docs/superpowers/plans/2026-12-17-dtl-platform.md
```

---

## Phase A - Foundation

### Task 1: Shared stylesheet + site navigation

**Files:**
- Create: `assets/css/style.css`
- Modify: `home-page.html`

**Interfaces:**
- Produces: `style.css` with all current selectors (`.hero`, `.section`, `.card`, `.branch-card`, `.site-nav` new) so later pages reuse the same design.

- [ ] **Step 1: Move the CSS verbatim**
  Copy the entire `<style>` block of `home-page.html` (lines 10-345) into `assets/css/style.css`, unchanged. Add at the end:

```css
/* ---------- NAV ---------- */
.site-nav { position:sticky; top:0; z-index:50; display:flex; flex-wrap:wrap; justify-content:center; gap:14px; padding:14px 18px; background:rgba(1,47,84,.9); backdrop-filter:blur(8px); }
.site-nav a { color:#fff; text-decoration:none; font-weight:700; padding:8px 16px; border-radius:10px; background:rgba(255,255,255,.12); transition:.25s; }
.site-nav a:hover { background:linear-gradient(90deg,#ff692d,#db4306); }
@media (max-width:700px){ .site-nav { gap:8px; padding:10px; } .site-nav a { padding:6px 10px; font-size:14px; } }
```

- [ ] **Step 2: Update `home-page.html`**
  Replace the `<style>...</style>` block with `<link rel="stylesheet" href="assets/css/style.css">`. Right after `<body>` add:

```html
<nav class="site-nav">
    <a href="home-page.html">الرئيسية</a>
    <a href="team-committees.html">لجان الفريق</a>
    <a href="login.html">تسجيل الدخول</a>
    <a href="register.html">إنشاء حساب</a>
</nav>
```

- [ ] **Step 3: Verify in the browser**
  Open `home-page.html` with the in-app browser. Expected: exactly the previous look (hero, cards, branches, donation, social) plus the nav bar; no unstyled content.

### Task 2: Database test harness + base schema + seed

**Files:**
- Create: `package.json`, `tests/db/helpers.mjs`, `tests/db/schema.test.mjs`, `supabase/migrations/202612170001_schema.sql`, `supabase/seed.sql`

**Interfaces:**
- Produces: tables `branches(id uuid, name text, slug text)`, `committees(id uuid, branch_id uuid, code text, kind committee_kind)`, `profiles(id uuid = auth.users.id, full_name, phone, role user_role, branch_id, committee_id, status account_status, created_at)`, `board_members`, `activities`, `pharmacies`; enums `user_role('super_admin','supervisor','member')`, `account_status('pending','active','rejected')`, `committee_kind('committee','pharmacy')`.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "dtl-platform",
  "private": true,
  "type": "module",
  "scripts": { "test": "node --test tests/" }
}
```

Run: `npm.cmd install --save-dev @electric-sql/pglite`
Expected: `node_modules` created and `devDependencies` added to `package.json`, no errors.

- [ ] **Step 2: Write the PGlite harness `tests/db/helpers.mjs`**

```js
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Supabase stubs so the real migrations run on plain Postgres
const SUPABASE_STUBS = `
  create schema if not exists auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb
  );
  create or replace function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  create role anon nologin;
  create role authenticated nologin;
`;

export async function createTestDb() {
  const db = await new PGlite();
  await db.exec(SUPABASE_STUBS);
  const dir = join(root, 'supabase', 'migrations');
  for (const file of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(dir, file), 'utf8'));
  }
  await db.exec(readFileSync(join(root, 'supabase', 'seed.sql'), 'utf8'));
  return db;
}

// Query as a signed-in user (RLS applies: role `authenticated`)
export async function actAs(db, userId) {
  await db.exec('reset role');
  await db.exec('set role authenticated');
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId ?? '']);
}

export async function actAsAnon(db) {
  await db.exec('reset role');
  await db.exec('set role anon');
  await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
}

// Insert an auth user; the DB trigger should create the profile
export async function signupUser(db, { fullName = 'مستخدم', requestedRole = 'member', branchId, committeeId, phone = '01000000000' } = {}) {
  const { rows } = await db.query(
    `insert into auth.users (raw_user_meta_data) values ($1) returning id`,
    [JSON.stringify({ full_name: fullName, phone, requested_role: requestedRole, branch_id: branchId, committee_id: committeeId })]
  );
  return rows[0].id;
}

export async function branchIds(db) {
  const { rows } = await db.query('select slug, id from branches');
  return Object.fromEntries(rows.map(r => [r.slug, r.id]));
}

export async function committeeId(db, branchId, code) {
  const { rows } = await db.query('select id from committees where branch_id = $1 and code = $2', [branchId, code]);
  return rows[0].id;
}
```

- [ ] **Step 3: Write the failing schema test `tests/db/schema.test.mjs`**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers.mjs';

test('seed has both branches and 8 committees per branch', async () => {
  const db = await createTestDb();
  const branches = (await db.query('select name, slug from branches order by slug')).rows;
  assert.deepEqual(branches.map(b => b.name), ['دمنهور', 'كوم حمادة']);
  const committees = (await db.query('select branch_id, code, kind from committees')).rows;
  assert.equal(committees.length, 16);
  for (const code of ['HR', 'PR', 'FR', 'OC', 'MB', 'Marketing', 'PC']) {
    assert.equal(committees.filter(c => c.code === code).length, 2, `${code} in both branches`);
  }
  const pharmacy = committees.filter(c => c.kind === 'pharmacy');
  assert.equal(pharmacy.length, 2);
  assert.ok(pharmacy.every(c => c.code === 'Pharmacy'));
});
```

- [ ] **Step 4: Run to verify it fails**

Run: `npm.cmd test`
Expected: FAIL - `ENOENT ... supabase\migrations` (nothing created yet).

- [ ] **Step 5: Write the schema migration `supabase/migrations/202612170001_schema.sql`**

```sql
-- gen_random_uuid() is built into Postgres 13+ (Supabase and PGlite both qualify)

create type user_role as enum ('super_admin', 'supervisor', 'member');
create type account_status as enum ('pending', 'active', 'rejected');
create type committee_kind as enum ('committee', 'pharmacy');

create table branches (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique
);

create table committees (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade,
  code text not null,
  kind committee_kind not null default 'committee',
  unique (branch_id, code)
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  role user_role not null default 'member',
  branch_id uuid references branches(id),
  committee_id uuid references committees(id),
  status account_status not null default 'pending',
  created_at timestamptz not null default now()
);

create table board_members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  title text,
  image_url text,
  sort_order int not null default 0,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table activities (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade,
  title text not null,
  description text,
  category text not null,          -- 'قوافل' | 'حملات توعية' | 'إنجازات الأطباء'
  image_url text,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table pharmacies (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade,
  name text not null,
  description text,
  image_url text,
  sort_order int not null default 0,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
```

- [ ] **Step 6: Write `supabase/seed.sql`**

```sql
insert into branches (name, slug) values
  ('كوم حمادة', 'komhamada'),
  ('دمنهور', 'damanhour');

insert into committees (branch_id, code, kind)
select b.id, c.code, c.kind::committee_kind
from branches b
cross join (values
  ('HR', 'committee'), ('PR', 'committee'), ('FR', 'committee'),
  ('OC', 'committee'), ('MB', 'committee'), ('Marketing', 'committee'),
  ('PC', 'committee'), ('Pharmacy', 'pharmacy')
) as c(code, kind);
```

- [ ] **Step 7: Run the test to verify it passes**

Run: `npm.cmd test`
Expected: PASS (1 test).

### Task 3: RLS policies, privilege guards and setup docs

**Files:**
- Create: `supabase/migrations/202612170002_rls.sql`, `tests/db/rls.test.mjs`, `supabase/tests/rls_test.sql`, `SETUP.md`

**Interfaces:**
- Produces: SQL helpers `public.is_super_admin()`, `public.is_active_user()`, `public.is_hr_supervisor_of(branch uuid)`, `public.is_pharmacy_supervisor_of(branch uuid)` (all `security definer`, `stable`), trigger `on_auth_user_created` (creates pending profile), trigger `guard_profile_update`.
- Consumes: tables from Task 2.

- [ ] **Step 1: Write the failing RLS test `tests/db/rls.test.mjs`** (covers Review Focus 1-7 and 9)

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, actAs, actAsAnon, signupUser, branchIds, committeeId } from './helpers.mjs';

async function setup() {
  const db = await createTestDb();
  const b = await branchIds(db);
  const hrA = await signupUser(db, { fullName: 'HR أ', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: await committeeId(db, b.komhamada, 'HR') });
  const hrB = await signupUser(db, { fullName: 'HR ب', requestedRole: 'supervisor', branchId: b.damanhour, committeeId: await committeeId(db, b.damanhour, 'HR') });
  const prA = await signupUser(db, { fullName: 'PR أ', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: await committeeId(db, b.komhamada, 'PR') });
  const phA = await signupUser(db, { fullName: 'صيدلية أ', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: await committeeId(db, b.komhamada, 'Pharmacy') });
  const memberA = await signupUser(db, { fullName: 'عضو أ', branchId: b.komhamada, committeeId: await committeeId(db, b.komhamada, 'PR') });
  const superAdmin = await signupUser(db, { fullName: 'سوبر' });
  await db.exec(`update profiles set role='super_admin', status='active' where id='${superAdmin}'`);
  await db.exec(`update profiles set status='active' where id in ('${hrA}','${hrB}','${prA}','${phA}')`);
  return { db, b, hrA, hrB, prA, phA, memberA, superAdmin };
}

test('registration can never grant admin or active status', async () => {
  const { db } = await setup();
  const evil = await signupUser(db, { requestedRole: 'super_admin' });
  const { rows } = await db.query('select role, status from profiles where id = $1', [evil]);
  assert.equal(rows[0].role, 'member');
  assert.equal(rows[0].status, 'pending');
});

test('HR supervisor approves member in own branch only', async () => {
  const { db, hrA, hrB, memberA } = await setup();
  await actAs(db, hrB);
  let res = await db.query(`update profiles set status='active' where id=$1 returning id`, [memberA]);
  assert.equal(res.rows.length, 0, 'other branch: no rows');
  await actAs(db, hrA);
  res = await db.query(`update profiles set status='active' where id=$1 returning id`, [memberA]);
  assert.equal(res.rows.length, 1, 'own branch: approved');
});

test('HR supervisor cannot escalate role/branch/committee while approving', async () => {
  const { db, hrA, memberA, b } = await setup();
  await actAs(db, hrA);
  await assert.rejects(
    db.query(`update profiles set role='super_admin', status='active' where id=$1`, [memberA]),
    /غير مسموح/
  );
  const { rows } = await db.query('select role, status from profiles where id=$1', [memberA]);
  assert.equal(rows[0].role, 'member');
  assert.equal(rows[0].status, 'pending');
});

test('pending user sees only own profile', async () => {
  const { db, memberA, hrA } = await setup();
  await actAs(db, memberA);
  const { rows } = await db.query('select id from profiles');
  assert.deepEqual(rows.map(r => r.id), [memberA]);
});

test('activity permissions are branch- and committee-scoped', async () => {
  const { db, b, hrA, hrB, prA } = await setup();
  await actAs(db, hrA);
  let res = await db.query(`insert into activities (branch_id, title, category) values ($1,'قافلة','قوافل') returning id`, [b.komhamada]);
  assert.equal(res.rows.length, 1);
  res = await db.query(`insert into activities (branch_id, title, category) values ($1,'قافلة ب','قوافل') returning id`, [b.damanhour]);
  assert.equal(res.rows.length, 0, 'cannot write the other branch');
  await actAs(db, hrB);
  res = await db.query(`insert into activities (branch_id, title, category) values ($1,'قافلة ب','قوافل') returning id`, [b.damanhour]);
  assert.equal(res.rows.length, 1);
  await actAs(db, prA);
  res = await db.query(`insert into activities (branch_id, title, category) values ($1,'PR','قوافل') returning id`, [b.komhamada]);
  assert.equal(res.rows.length, 0, 'only HR supervisors');
});

test('pharmacies: only pharmacy supervisors of that branch (or super admin)', async () => {
  const { db, b, phA, hrA, superAdmin } = await setup();
  await actAs(db, phA);
  let res = await db.query(`insert into pharmacies (branch_id, name) values ($1,'صيدلية') returning id`, [b.komhamada]);
  assert.equal(res.rows.length, 1);
  await actAs(db, hrA);
  res = await db.query(`insert into pharmacies (branch_id, name) values ($1,'صيدلية HR') returning id`, [b.komhamada]);
  assert.equal(res.rows.length, 0);
  await actAs(db, superAdmin);
  res = await db.query(`insert into pharmacies (branch_id, name) values ($1,'صيدلية سوبر') returning id`, [b.komhamada]);
  assert.equal(res.rows.length, 1);
});

test('board members: super admin only; public can read', async () => {
  const { db, superAdmin, hrA } = await setup();
  await actAs(db, hrA);
  let res = await db.query(`insert into board_members (full_name) values ('عضو مجلس') returning id`);
  assert.equal(res.rows.length, 0);
  await actAs(db, superAdmin);
  res = await db.query(`insert into board_members (full_name) values ('عضو مجلس') returning id`);
  assert.equal(res.rows.length, 1);
  await actAsAnon(db);
  const { rows } = await db.query('select full_name from board_members');
  assert.equal(rows.length, 1);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm.cmd test`
Expected: FAIL - RLS tests fail (e.g. `permission denied for table profiles` or the registration test sees `super_admin`), while the Task 2 schema test still passes.

- [ ] **Step 3: Write `supabase/migrations/202612170002_rls.sql`**

Structure (implementer writes the SQL):

```sql
-- 1) Helpers (security definer + fixed search_path so they can read profiles under RLS)
create or replace function public.my_profile() returns profiles
language sql stable security definer set search_path = public as $$
  select * from profiles where id = auth.uid()
$$;
create or replace function public.is_super_admin() returns boolean ...  -- role = 'super_admin' and status = 'active'
create or replace function public.is_active_user() returns boolean ...   -- status = 'active'
create or replace function public.is_hr_supervisor_of(b uuid) returns boolean ...      -- active, role supervisor, own branch = b, committee code 'HR'
create or replace function public.is_pharmacy_supervisor_of(b uuid) returns boolean ...-- active, role supervisor, own branch = b, committee kind 'pharmacy'

-- 2) New auth user -> pending profile (role capped, never admin)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_branch uuid := nullif(meta->>'branch_id', '')::uuid;
  v_committee uuid := nullif(meta->>'committee_id', '')::uuid;
begin
  if v_committee is not null and not exists (
    select 1 from committees where id = v_committee and branch_id = v_branch
  ) then
    raise exception 'اللجنة لا تتبع هذا الفرع';
  end if;
  insert into profiles (id, full_name, phone, role, branch_id, committee_id, status)
  values (
    new.id,
    coalesce(nullif(meta->>'full_name', ''), 'مستخدم'),
    meta->>'phone',
    case when meta->>'requested_role' = 'supervisor' then 'supervisor'::user_role else 'member'::user_role end,
    v_branch, v_committee, 'pending'
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3) Guard trigger: the only legal profile updates
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- direct database access (SQL editor, migrations, service role) is trusted
  if auth.uid() is null then return new; end if;
  if is_super_admin() then return new; end if;
  if new.role <> old.role or new.branch_id is distinct from old.branch_id
     or new.committee_id is distinct from old.committee_id then
    raise exception 'غير مسموح بتغيير الدور أو الفرع أو اللجنة';
  end if;
  if new.status <> old.status then
    if not (is_hr_supervisor_of(old.branch_id) and old.role = 'member'
            and new.status in ('active', 'rejected')) then
      raise exception 'غير مسموح بتغيير حالة هذا الحساب';
    end if;
    return new;
  end if;
  if new.id <> auth.uid() then
    raise exception 'غير مسموح';
  end if;
  return new;
end $$;
create trigger guard_profile_update before update on profiles
  for each row execute function public.guard_profile_update();

-- 4) Enable RLS everywhere + policies
alter table branches enable row level security;      -- select to anon/authenticated
alter table committees enable row level security;    -- select to anon/authenticated
alter table profiles enable row level security;      -- select: own row OR super admin OR HR supervisor same branch
                                                    -- update: own row / HR approve (USING limits rows) / super admin
                                                    -- delete: super admin
alter table board_members enable row level security; -- select anon; write super admin
alter table activities enable row level security;    -- select anon; write super admin OR HR supervisor of branch_id
alter table pharmacies enable row level security;    -- select anon; write super admin OR pharmacy supervisor of branch_id

-- 5) Grants (Supabase's anon/authenticated roles)
grant usage on schema public to anon, authenticated;
grant select on branches, committees, board_members, activities, pharmacies to anon;
grant select, insert, update, delete on all tables to authenticated;
```

Policy matrix (exact conditions):

| table | operation | who |
|---|---|---|
| branches, committees | select | everyone (anon + authenticated) |
| branches, committees | all | super admin |
| profiles | select | own row; super admin all; HR supervisor: rows of own branch |
| profiles | update | own row (trigger limits columns); HR supervisor: `role='member' and branch_id = my branch`; super admin all |
| profiles | delete | super admin |
| board_members | select | everyone |
| board_members | insert/update/delete | super admin |
| activities | select | everyone |
| activities | insert | super admin or `branch_id` satisfies `is_hr_supervisor_of` (WITH CHECK); `created_by = auth.uid()` |
| activities | update/delete | super admin or HR supervisor of the row's branch |
| pharmacies | select | everyone |
| pharmacies | insert | super admin or `is_pharmacy_supervisor_of(branch_id)`; `created_by = auth.uid()` |
| pharmacies | update/delete | super admin or pharmacy supervisor of the row's branch |

Notes for the implementer: policies that call the helpers must not select `profiles` inline (that recurses into RLS) - always through the `security definer` helpers. `profiles` has **no insert policy** (the trigger is the only creator). The guard trigger lets `auth.uid() is null` through on purpose: the SQL editor, migrations and the service role are trusted; API requests always carry a JWT, and anon has no policies on `profiles` anyway.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm.cmd test`
Expected: PASS - all tests in `schema.test.mjs` and `rls.test.mjs`.

- [ ] **Step 5: Write `supabase/tests/rls_test.sql`**
  Port the same scenarios to plain SQL (`select ... as test_name` with `\echo` or a `do $$ begin if ... then raise exception 'failed'; end if; end $$;` blocks) so they can be pasted into the Supabase SQL editor. Add a header comment: "Run in Supabase SQL editor on a fresh project, then roll back (wrapped in begin; ... rollback;)". No local run is possible without a Supabase project - this step is delivered, not executed here.

- [ ] **Step 6: Write `SETUP.md`**
  Contents: create a Supabase project; copy Project URL + anon key into `assets/js/config.js`; run migrations in order in the SQL editor; run `seed.sql`; deploy the static files (GitHub Pages works - it stays static); create the first Super Admin: sign up normally, then in SQL editor run `update profiles set role='super_admin', status='active' where id = '<user-id>';`; note about email confirmation setting; note that the anon key is public and security comes from RLS.

### Task 4: Supabase client + permission helpers

**Files:**
- Create: `assets/js/config.js`, `assets/js/supabase-client.js`, `assets/js/lib/permissions.js`, `tests/permissions.test.js`

**Interfaces:**
- Produces: `supabase` (client or `null`), `isConfigured()`, and pure helpers used by every page: `canApproveMembers(profile)`, `canApproveSupervisors(profile)`, `canManageActivities(profile)`, `canManageBoard(profile)`, `canManagePharmacies(profile)`, `isApproved(profile)`, `isSuperAdmin(profile)`, `isPending(profile)`.

- [ ] **Step 1: Write the failing test `tests/permissions.test.js`**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isApproved, isPending, isSuperAdmin, canApproveMembers,
  canApproveSupervisors, canManageActivities, canManageBoard, canManagePharmacies
} from '../assets/js/lib/permissions.js';

const superAdmin = { id: '1', role: 'super_admin', status: 'active', committee_code: null };
const hrSupervisor = { id: '2', role: 'supervisor', status: 'active', committee_code: 'HR' };
const prSupervisor = { id: '3', role: 'supervisor', status: 'active', committee_code: 'PR' };
const phSupervisor = { id: '4', role: 'supervisor', status: 'active', committee_code: 'Pharmacy' };
const member = { id: '5', role: 'member', status: 'pending', committee_code: 'HR' };

test('status helpers', () => {
  assert.equal(isApproved(superAdmin), true);
  assert.equal(isPending(member), true);
  assert.equal(isApproved(member), false);
});

test('role helpers', () => {
  assert.equal(isSuperAdmin(superAdmin), true);
  assert.equal(isSuperAdmin(hrSupervisor), false);
});

test('approval helpers', () => {
  assert.equal(canApproveMembers(hrSupervisor), true);
  assert.equal(canApproveMembers(prSupervisor), false);
  assert.equal(canApproveMembers(member), false);
  assert.equal(canApproveSupervisors(superAdmin), true);
  assert.equal(canApproveSupervisors(hrSupervisor), false);
});

test('content helpers', () => {
  assert.equal(canManageActivities(hrSupervisor), true);
  assert.equal(canManageActivities(superAdmin), true);
  assert.equal(canManageActivities(prSupervisor), false);
  assert.equal(canManageBoard(superAdmin), true);
  assert.equal(canManageBoard(hrSupervisor), false);
  assert.equal(canManagePharmacies(phSupervisor), true);
  assert.equal(canManagePharmacies(hrSupervisor), false);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm.cmd test`
Expected: FAIL - `Cannot find module ... permissions.js`.

- [ ] **Step 3: Implement `assets/js/lib/permissions.js`**

```js
export const isApproved = (p) => Boolean(p) && p.status === 'active';
export const isPending = (p) => Boolean(p) && p.status === 'pending';
export const isSuperAdmin = (p) => Boolean(p) && p.role === 'super_admin' && isApproved(p);
export const canApproveMembers = (p) => isApproved(p) && p.role === 'supervisor' && p.committee_code === 'HR';
export const canApproveSupervisors = (p) => isSuperAdmin(p);
export const canManageActivities = (p) => isSuperAdmin(p) || (isApproved(p) && p.role === 'supervisor' && p.committee_code === 'HR');
export const canManageBoard = (p) => isSuperAdmin(p);
export const canManagePharmacies = (p) => isSuperAdmin(p) || (isApproved(p) && p.role === 'supervisor' && p.committee_code === 'Pharmacy');
```

(These mirror the RLS policies - they only decide what to render; the database decides what is allowed.)

- [ ] **Step 4: Run to verify it passes**

Run: `npm.cmd test`
Expected: PASS.

- [ ] **Step 5: Create `assets/js/config.js` and `assets/js/supabase-client.js`**

```js
// config.js
export const SUPABASE_URL = '';      // e.g. https://xxxx.supabase.co
export const SUPABASE_ANON_KEY = ''; // public anon key
```

```js
// supabase-client.js
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const isConfigured = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const supabase = isConfigured() ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
```

- [ ] **Step 6: Verify syntax**

Run: `node --check assets/js/supabase-client.js` and `node --check assets/js/lib/permissions.js`
Expected: no output (valid syntax).

---

## Phase B - Accounts, registration and approvals

### Task 5: Registration page

**Files:**
- Create: `register.html`, `assets/js/register.js`, `assets/js/lib/validation.js`, `tests/validation.test.js`

**Interfaces:**
- Consumes: `supabase`/`isConfigured` (Task 4), `branches`/`committees` tables.
- Produces: `validateRegistration({ fullName, phone, email, password, role, branchId, committeeId, committees })` → `{ ok: boolean, errors: string[] }` and the register form.

- [ ] **Step 1: Write the failing test `tests/validation.test.js`**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRegistration } from '../assets/js/lib/validation.js';

const committees = [{ id: 'c1', branch_id: 'b1' }, { id: 'c2', branch_id: 'b2' }];
const base = { fullName: 'أحمد', phone: '01000000000', email: 'a@b.com', password: '12345678', role: 'member', branchId: 'b1', committeeId: 'c1', committees };

test('valid registration', () => {
  assert.equal(validateRegistration(base).ok, true);
});

test('required fields', () => {
  for (const field of ['fullName', 'email', 'password', 'branchId', 'committeeId']) {
    const result = validateRegistration({ ...base, [field]: '' });
    assert.equal(result.ok, false, field);
  }
});

test('password minimum 8 and valid email', () => {
  assert.equal(validateRegistration({ ...base, password: '123' }).ok, false);
  assert.equal(validateRegistration({ ...base, email: 'not-an-email' }).ok, false);
});

test('role limited to member or supervisor', () => {
  assert.equal(validateRegistration({ ...base, role: 'super_admin' }).ok, false);
  assert.equal(validateRegistration({ ...base, role: 'supervisor' }).ok, true);
});

test('committee must belong to branch', () => {
  assert.equal(validateRegistration({ ...base, committeeId: 'c2' }).ok, false);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm.cmd test`
Expected: FAIL - module not found.

- [ ] **Step 3: Implement `assets/js/lib/validation.js`**

`validateRegistration` returns Arabic error messages (`'الاسم مطلوب'`, `'البريد الإلكتروني غير صحيح'`, `'كلمة المرور 8 أحرف على الأقل'`, `'الفرع مطلوب'`, `'اللجنة مطلوبة'`, `'نوع الحساب غير صحيح'`, `'اللجنة لا تتبع هذا الفرع'`), email check `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`, role must be `member` or `supervisor`, committee must exist in `committees` with matching `branch_id`.

- [ ] **Step 4: Run to verify it passes**

Run: `npm.cmd test`
Expected: PASS.

- [ ] **Step 5: Build `register.html` + `assets/js/register.js`**
  RTL page reusing `assets/css/style.css`. Fields: الاسم بالكامل, رقم الهاتف, البريد الإلكتروني, كلمة المرور, الفرع (`كوم حمادة`/`دمنهور` from DB), اللجنة (loaded for the chosen branch, includes `فريق الصيدلة`), نوع الحساب: `عضو` / `مشرف` (radio). On submit: validate locally, then:

```js
const { error } = await supabase.auth.signUp({
  email, password,
  options: { data: { full_name: fullName, phone, requested_role: role, branch_id: branchId, committee_id: committeeId } }
});
```

  Success message, exactly: member → `تم إنشاء الحساب - طلبك تحت المراجعة من HR`; supervisor → `تم إنشاء الحساب - طلبك تحت المراجعة من الإدارة العليا`. If `!isConfigured()` render: `المنصة غير متصلة بقاعدة البيانات بعد`. Link to `login.html`.

- [ ] **Step 6: Verify in the browser**
  Open `register.html`. Expected: form renders RTL and responsive; with empty config the "not connected" notice appears; `node --check assets/js/register.js` passes.

### Task 6: Login, logout, session and dashboard shell

**Files:**
- Create: `login.html`, `assets/js/auth.js`, `dashboard.html`, `assets/js/dashboard.js`, `assets/js/data/profiles.js`

**Interfaces:**
- Consumes: `supabase`, `isConfigured`, `isApproved`, `isPending`.
- Produces: `getOwnProfile()` (joins `profiles` with `committees.code` as `committee_code` and `branches.name`), `signIn(email, password)`, `signOut()`, `requireSession()` (redirects to `login.html`).

- [ ] **Step 1: Implement `assets/js/data/profiles.js`**

```js
import { supabase } from '../supabase-client.js';

export async function getOwnProfile() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, role, status, branch_id, committee_id, branches(name), committees(code)')
    .eq('id', user.id)
    .single();
  if (error) throw error;
  return { ...data, branch_name: data.branches?.name ?? null, committee_code: data.committees?.code ?? null };
}
```

- [ ] **Step 2: Build `login.html` + `assets/js/auth.js`**
  Fields: البريد الإلكتروني, كلمة المرور, button `تسجيل الدخول`; on success redirect to `dashboard.html`; error message `بيانات الدخول غير صحيحة`; link `إنشاء حساب`.

- [ ] **Step 3: Build `dashboard.html` + `assets/js/dashboard.js` shell**
  On load: if no session → `login.html`. Render a profile card: الاسم, الدور (`Super Admin`/`مشرف`/`عضو`), الفرع, اللجنة, الحالة (`قيد المراجعة`/`نشط`/`مرفوض`), and `تسجيل الخروج`. If not approved: show only the pending/rejected message and logout - **no** committee content (Review Focus 4):

```html
<div class="pending-box">حسابك قيد المراجعة. سيتم تفعيله بعد الموافقة.</div>
```

  If approved: render empty panel containers with ids `#approvals-panel`, `#activities-admin`, `#board-admin`, `#pharmacies-admin` (filled by Tasks 7, 8, 10, 11, 12).

- [ ] **Step 4: Verify**
  `node --check` on both JS files; open `dashboard.html` in the browser → redirected to `login.html` (no session). With empty config the pages show the "not connected" notice instead of crashing.

### Task 7: HR member approvals

**Files:**
- Modify: `assets/js/lib/permissions.js` (no change needed - `canApproveMembers` exists), `assets/js/data/profiles.js`, `assets/js/dashboard.js`
- Test: `tests/db/rls.test.mjs` already covers the server side (Task 3, Review Focus 2-3)

**Interfaces:**
- Produces: `listPendingMembers(branchId)` → pending `member` rows of that branch; `setMemberStatus(id, status)` with `status` in `active`/`rejected`.

- [ ] **Step 1: Add data functions**

```js
export async function listPendingMembers(branchId) {
  const { data, error } = await supabase.from('profiles')
    .select('id, full_name, phone, created_at')
    .eq('branch_id', branchId).eq('role', 'member').eq('status', 'pending')
    .order('created_at');
  if (error) throw error;
  return data;
}
export async function setMemberStatus(id, status) {
  const { error } = await supabase.from('profiles').update({ status }).eq('id', id);
  if (error) throw error;
}
```

- [ ] **Step 2: Render the panel in `dashboard.js` when `canApproveMembers(profile)`**
  Table rows with name/phone and buttons `موافقة` / `رفض`. After each action reload the list. Show `لا توجد طلبات جديدة` when empty. Errors show `حدث خطأ - تأكد من صلاحياتك`.
  Note: the UI must show only members of the supervisor's own branch (`profile.branch_id`) - the database enforces it anyway.

- [ ] **Step 3: Verify**
  Server rules: `npm.cmd test` still PASS. UI: `node --check assets/js/dashboard.js`. If a Supabase project is configured, sign in as an HR supervisor → approve a member → row disappears; try the other branch's member id via console → 0 rows.

### Task 8: Super Admin approvals and users list

**Files:**
- Modify: `assets/js/data/profiles.js`, `assets/js/dashboard.js`

**Interfaces:**
- Produces: `listPendingSupervisors()`; `setSupervisorStatus(id, status)`; `listAllProfiles()` (super admin only, returns role/branch/committee/status).

- [ ] **Step 1: Add data functions** (`listPendingSupervisors`: `role='supervisor', status='pending'`; `setSupervisorStatus` updates status; `listAllProfiles` selects `id, full_name, phone, role, status, branches(name), committees(code)` ordered by `created_at`).

- [ ] **Step 2: Render in `dashboard.js` when `canApproveSupervisors(profile)`**
  Section `طلبات المشرفين` with `موافقة` / `رفض`, plus a read-only table of all users (الاسم، الدور، الفرع، اللجنة، الحالة).

- [ ] **Step 3: Verify**
  `node --check assets/js/dashboard.js`; `npm.cmd test` PASS (the `rls.test.mjs` super-admin update path covers the server side).

---

## Phase C - Main platform content

### Task 9: Public activities gallery on the home page

**Files:**
- Create: `assets/js/lib/escape.js`, `assets/js/lib/render.js`, `assets/js/data/activities.js`, `assets/js/home.js`
- Modify: `home-page.html`
- Test: `tests/escape.test.js`, `tests/render.test.js`

**Interfaces:**
- Produces: `escapeHtml(value)`; `renderActivityCard(activity)` → HTML string; `listActivities()` → all activities ordered by `created_at desc`; section `#activities`.

- [ ] **Step 1: Write the failing tests**

```js
// tests/escape.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml } from '../assets/js/lib/escape.js';

test('escapes html special characters', () => {
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(escapeHtml(`"quote" & 'single'`), '&quot;quote&quot; &amp; &#39;single&#39;');
  assert.equal(escapeHtml(null), '');
});
```

```js
// tests/render.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderActivityCard } from '../assets/js/lib/render.js';

test('renders title, category and description', () => {
  const html = renderActivityCard({ title: 'قافلة طبية', category: 'قوافل', description: 'وصف', image_url: 'https://x/y.jpg', branches: { name: 'دمنهور' } });
  assert.match(html, /قافلة طبية/);
  assert.match(html, /قوافل/);
  assert.match(html, /دمنهور/);
});

test('escapes user content (XSS)', () => {
  const html = renderActivityCard({ title: '<script>alert(1)</script>', category: 'قوافل', description: '<b>x</b>', image_url: null });
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<b>x</b>'));
  assert.match(html, /&lt;script&gt;/);
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npm.cmd test`
Expected: FAIL - modules not found.

- [ ] **Step 3: Implement `escape.js` and `render.js`**
  `escapeHtml` maps `& < > " '` (null/undefined → `''`). `renderActivityCard` returns a `.card` div with image (only when `image_url`), escaped title, category badge, escaped description, branch name when present.

- [ ] **Step 4: Run to verify they pass**

Run: `npm.cmd test`
Expected: PASS.

- [ ] **Step 5: Add the section to `home-page.html` + `assets/js/home.js`**

```html
<section class="section" id="activities-section">
    <div class="section-title">معرض الأنشطة والفعاليات</div>
    <p class="section-sub">إنجازات الأطباء - القوافل وحملات التوعية</p>
    <div class="card-grid" id="activities"></div>
</section>
```

  `home.js`: `import { supabase, isConfigured } from './supabase-client.js'`; if not configured or no rows → render `<div class="card">لا توجد أنشطة منشورة بعد</div>`; else map `renderActivityCard`. Add `<script type="module" src="assets/js/home.js"></script>` before `</body>`. Add `.section-sub` style to `style.css`.

- [ ] **Step 6: Verify in the browser**
  Open `home-page.html`. Expected: the new section appears between branches and donations (or before التبرعات), with the empty state; no console errors (check the browser console log).

### Task 10: Activities management (HR supervisors + Super Admin)

**Files:**
- Create: `assets/js/data/activities.js` (extend), `assets/js/activities-admin.js`
- Modify: `assets/js/dashboard.js`, `dashboard.html`

**Interfaces:**
- Produces: `createActivity({ branchId, title, description, category, imageUrl })`, `updateActivity(id, fields)`, `deleteActivity(id)`, `listActivitiesByBranch()`; dashboard section `#activities-admin` rendered when `canManageActivities(profile)`.

- [ ] **Step 1: Implement data functions** (`created_by` = current user id; branch = supervisor's branch, Super Admin picks the branch).

- [ ] **Step 2: Build the admin panel**
  Form fields: العنوان, الوصف, الفئة (`قوافل`/`حملات توعية`/`إنجازات الأطباء`), رابط الصورة. List of existing activities with `تعديل`/`حذف`. Success `تم الحفظ`; error `حدث خطأ - تأكد من صلاحياتك`.

- [ ] **Step 3: Verify**
  `node --check assets/js/activities-admin.js`; server rules covered by `tests/db/rls.test.mjs` (Task 3, Review Focus 6-7); `npm.cmd test` PASS.

### Task 11: Board members - public section + Super Admin management

**Files:**
- Create: `assets/js/data/board-members.js`, `assets/js/board-admin.js`
- Modify: `home-page.html`, `assets/js/home.js`, `assets/js/lib/render.js`, `assets/js/dashboard.js`, `tests/render.test.js`

**Interfaces:**
- Produces: `renderBoardMemberCard(member)`; `listBoardMembers()`, `createBoardMember()`, `updateBoardMember()`, `deleteBoardMember()`.

- [ ] **Step 1: Add a failing test to `tests/render.test.js`**

```js
test('board member card escapes name', () => {
  const html = renderBoardMemberCard({ full_name: '<i>اسم</i>', title: 'الرئيس', image_url: null });
  assert.ok(!html.includes('<i>اسم</i>'));
  assert.match(html, /الرئيس/);
});
```

- [ ] **Step 2: Run to verify it fails** - Run: `npm.cmd test` → FAIL (`renderBoardMemberCard` is not exported).

- [ ] **Step 3: Implement `renderBoardMemberCard`** (same pattern as activities: image when present, escaped name/title).

- [ ] **Step 4: Run to verify it passes** - Run: `npm.cmd test` → PASS.

- [ ] **Step 5: Add the public section to `home-page.html`**

```html
<section class="section" id="board-section">
    <div class="section-title">أعضاء المجلس</div>
    <div class="card-grid" id="board-members"></div>
</section>
```

  `home.js` renders members (empty state `لا يوجد أعضاء مجلس منشورون بعد`).

- [ ] **Step 6: Admin panel** in `dashboard.js` when `canManageBoard(profile)`: form (الاسم, المنصب, رابط الصورة, الترتيب) + list with `تعديل`/`حذف`.

- [ ] **Step 7: Verify** - `npm.cmd test` PASS; open `home-page.html` → section renders with empty state.

### Task 12: Pharmacies showcase - public section + فريق الصيدلة management

**Files:**
- Create: `assets/js/data/pharmacies.js`, `assets/js/pharmacies-admin.js`
- Modify: `home-page.html`, `assets/js/home.js`, `assets/js/lib/render.js`, `assets/js/dashboard.js`, `tests/render.test.js`

**Interfaces:**
- Produces: `renderPharmacyCard(pharmacy)`; `listPharmacies()`, `createPharmacy()`, `updatePharmacy()`, `deletePharmacy()`.

- [ ] **Step 1: Add a failing test to `tests/render.test.js`**

```js
test('pharmacy card escapes name and shows branch', () => {
  const html = renderPharmacyCard({ name: '<b>صيدلية</b>', description: null, image_url: null, branches: { name: 'كوم حمادة' } });
  assert.ok(!html.includes('<b>صيدلية</b>'));
  assert.match(html, /كوم حمادة/);
});
```

- [ ] **Step 2: Run to verify it fails** - Run: `npm.cmd test` → FAIL.

- [ ] **Step 3: Implement `renderPharmacyCard`** - same pattern.

- [ ] **Step 4: Run to verify it passes** - Run: `npm.cmd test` → PASS.

- [ ] **Step 5: Public section in `home-page.html`**

```html
<section class="section" id="pharmacies-section">
    <div class="section-title">معرض الصيدليات</div>
    <div class="card-grid" id="pharmacies"></div>
</section>
```

  Empty state: `لا توجد صيدليات منشورة بعد`.

- [ ] **Step 6: Admin panel** in `dashboard.js` when `canManagePharmacies(profile)`: form (الاسم, الوصف, رابط الصورة, الترتيب) + list with `تعديل`/`حذف`; branch = own branch (Super Admin picks).

- [ ] **Step 7: Verify** - `npm.cmd test` PASS; home page renders the section.

---

## Phase D - لجان الفريق

### Task 13: لجان الفريق overview page

**Files:**
- Create: `team-committees.html`, `assets/js/team-committees.js`
- Modify: `assets/js/lib/render.js`, `tests/render.test.js`

**Interfaces:**
- Produces: `renderCommitteeCard({ branchSlug, code, kind })` → link `committee.html?branch=<slug>&committee=<code>`, label `فريق الصيدلة` for kind `pharmacy` else the code.

- [ ] **Step 1: Add a failing test**

```js
test('committee card links to the committee page', () => {
  const html = renderCommitteeCard({ branchSlug: 'damanhour', code: 'HR', kind: 'committee' });
  assert.match(html, /committee\.html\?branch=damanhour&amp;committee=HR/);
  assert.match(html, /HR/);
  const ph = renderCommitteeCard({ branchSlug: 'damanhour', code: 'Pharmacy', kind: 'pharmacy' });
  assert.match(ph, /فريق الصيدلة/);
});
```

- [ ] **Step 2: Run to verify it fails** - Run: `npm.cmd test` → FAIL.

- [ ] **Step 3: Implement `renderCommitteeCard`** (escape everything; `&` in the URL is `&amp;` in HTML attributes).

- [ ] **Step 4: Run to verify it passes** - Run: `npm.cmd test` → PASS.

- [ ] **Step 5: Build `team-committees.html` + `assets/js/team-committees.js`**
  Hero: `لجان الفريق`. Two branch sections (`كوم حمادة` with `الفرع الرئيسي`, `دمنهور`) each with the 7 committees + `فريق الصيدلة` in a separate highlighted block. Load branches/committees from the DB (public read). CTAs: `تسجيل الدخول` → `login.html`, `إنشاء حساب` → `register.html`. Nav links back to `home-page.html`.

- [ ] **Step 6: Verify in the browser**
  Open `team-committees.html`. Expected: both branches with 8 cards each when configured (or an empty-state notice otherwise), responsive at 360px.

### Task 14: Committee detail page (branch/committee scoped)

**Files:**
- Create: `committee.html`, `assets/js/committee.js`, `assets/js/data/branches.js`

**Interfaces:**
- Produces: `getCommitteeBySlug(slug, code)` → committee + branch joined; page requires a session.

- [ ] **Step 1: Implement `assets/js/data/branches.js`**

```js
import { supabase } from '../supabase-client.js';
export async function listBranches() { /* select id, name, slug from branches */ }
export async function listCommittees(branchId) { /* select id, code, kind from committees where branch_id */ }
export async function getCommitteeBySlug(slug, code) {
  const { data, error } = await supabase.from('committees')
    .select('id, code, kind, branches(name, slug)').eq('code', code)
    .eq('branches.slug', slug).single();
  if (error) throw error;
  return data;
}
```

- [ ] **Step 2: Build `committee.html` + `committee.js`**
  No session → `login.html`. Read `?branch=`/`?committee=`; invalid params → error `اللجنة غير موجودة`. Show: الفرع, اللجنة (or `فريق الصيدلة`), and the profile rows the database lets this user read (`select id, full_name, role, status from profiles where committee_id = <id>` - a member sees only themselves, an HR supervisor sees their branch, Super Admin sees all; this is exactly what RLS returns, no extra rules). Title: `أعضاء يمكنك رؤيتهم`. Hide nothing client-side that the server would allow - and add nothing the server would deny.

- [ ] **Step 3: Verify**
  `node --check assets/js/committee.js`; without a session the page redirects to `login.html`; with a member account the list shows only that member (server rule already tested in `rls.test.mjs`).

### Task 15: Responsive polish + end-to-end verification

**Files:**
- Modify: `assets/css/style.css`, all new HTML pages

- [ ] **Step 1: Responsive pass**
  Add/verify `@media (max-width: 700px)` rules: nav wraps, `.card-grid` single column, forms full width, tables in `#approvals-panel`/`#board-admin` become stacked cards (`display:block` rows), font sizes reduced like the existing hero rules.

- [ ] **Step 2: Browser check at 360px and 768px**
  Open each page (`home-page.html`, `team-committees.html`, `login.html`, `register.html`, `dashboard.html`, `committee.html`).
  Expected: no horizontal scroll, all text readable, RTL correct, nav usable.

- [ ] **Step 3: Full test suite**

Run: `npm.cmd test`
Expected: PASS - schema, RLS, escape, render, validation and permissions tests all green.

- [ ] **Step 4: Requirement checklist** (verify each maps to a delivered piece)
  - 1.1 معرض الأنشطة والفعاليات (القوافل + حملات التوعية) - public section (Task 9) + management by HR supervisors/Super Admin (Task 10).
  - 1.2 أعضاء المجلس - public section + Super Admin only (Task 11, RLS in Task 3).
  - 1.3 معرض الصيدليات on home - public section + فريق الصيدلة management (Task 12).
  - 2.1 Super Admin sees all branches/committees - RLS (Task 3) + dashboard (Task 8).
  - 2.2 Two branches × 7 committees + separate فريق الصيدلة, member & supervisor registration - Tasks 2, 5, 13.
  - 2.3 فريق الصيدلة section - Tasks 2, 12, 13.
  - Permissions server-side - Tasks 3 + 7/8/10/11/12.
  - Own branch/committee only (except Super Admin) - RLS tests (Task 3) + Task 14.
  - Supervisor pending until Super Admin; member pending until HR - Tasks 3, 5, 6, 7, 8.
  - Mobile - Task 15.

- [ ] **Step 5: Hand to the user**
  Summarize what is delivered, the TBD list (committee-internal permissions), and what needs a real Supabase project (`SETUP.md`) to try end-to-end.
