# DTL Platform - Setup

The site stays static (HTML/CSS/JS); Supabase provides accounts, data and all permissions (Row Level Security). Everything below happens once, in the Supabase dashboard.

## 1. Create the Supabase project

1. Go to https://supabase.com and create a free project.
2. Wait for the database to finish provisioning.

## 2. Create the database

In **SQL Editor**, run every file in `supabase/migrations/` in filename order (paste the whole file each time), then `supabase/seed.sql` and `supabase/seed-discounts.sql` (the 106 member-discount entries imported from the old site.html). If your project already ran older migrations, run only the files it has not run yet (in filename order), then re-run `seed.sql` for any new seed rows.

`seed.sql` creates the two branches (كوم حمادة، دمنهور), the 7 committees per branch (HR, PR, FR, OC, MB, Marketing, PC), the separate فريق الصيدلة in each branch, and the discount offers shown in the popup on `site.html`.

Migration `202612170004_storage.sql` creates the public `media` storage bucket. Uploads to it are restricted to the Super Admin. The free plan includes ~1GB of storage: for bigger videos use an external URL instead (the forms accept links too), or upgrade the bucket - the storage layer is S3-compatible so a larger provider needs configuration only, not code changes.

## 3. Connect the site

In **Project Settings → API** copy the **Project URL** and the **anon public key**.

The site is static (no build step), so environment variables are compiled into a small config module:

1. Copy `.env.example` to `.env` and fill both values.
2. Run `npm.cmd run config` - it regenerates `assets/js/config.js` from `.env`.

(You can also edit `assets/js/config.js` by hand; `.env` is git-ignored and `config.js` keeps only public values.)

The anon key is public by design - it is safe in the page. **Never** put the `service_role` key in the site.

## 4. Create the first Super Admin

1. Register once through `register.html` (any branch/committee - it doesn't matter, it will be overwritten).
2. In the SQL Editor, find your user and promote it:

```sql
select id, full_name, role, status from profiles;
update profiles set role = 'super_admin', status = 'active', branch_id = null, committee_id = null
where id = '<your user id>';
```

From then on, the Super Admin approves supervisor accounts from the dashboard.

## 5. Email confirmation (optional)

By default Supabase asks users to confirm their email after registering. You can keep it (recommended) or disable it in **Authentication → Providers → Email**. Registration itself works either way - the pending profile is created at signup.

## 6. Deploy

The site is static, so GitHub Pages works: push the files and enable Pages. The Supabase backend stays on supabase.com - nothing needs a server of ours.

## 7. Tests (developer)

```powershell
npm.cmd install
npm.cmd test
```

- Unit + database/RLS tests run locally on real Postgres (PGlite, no Docker needed).
- `supabase/tests/rls_test.sql` can be pasted into the Supabase SQL Editor to verify the policies against the live project (it registers test accounts first - see the header of that file - and rolls everything back).

## Roles at a glance

| Role | Who approves them | Can do |
|---|---|---|
| عضو (member) | HR supervisors of their branch | Access their branch/committee only |
| مشرف (supervisor) | Super Admin | Access their branch/committee; HR supervisors also manage activities and member approvals; فريق الصيدلة supervisors manage the pharmacies showcase |
| Super Admin | (first one created manually) | Everything, all branches |

What members and supervisors can do *inside* a committee is still being decided - the database structure is ready for it, but no committee-internal permissions are granted yet.
