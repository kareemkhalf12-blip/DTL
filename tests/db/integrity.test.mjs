import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers.mjs';

test('every foreign key column is indexed', async () => {
  const db = await createTestDb();
  const { rows } = await db.query(`select indexname from pg_indexes where schemaname = 'public'`);
  const names = new Set(rows.map((r) => r.indexname));
  for (const idx of [
    'profiles_branch_id_idx', 'profiles_committee_id_idx',
    'activities_branch_id_idx', 'activities_created_by_idx',
    'pharmacies_branch_id_idx', 'pharmacies_created_by_idx',
    'member_titles_title_id_idx', 'project_media_project_id_idx',
    'project_members_profile_id_idx', 'feedback_profile_id_idx',
    'board_members_created_by_idx', 'projects_created_by_idx'
  ]) {
    assert.ok(names.has(idx), `missing index ${idx}`);
  }
});

test('every public table has RLS enabled', async () => {
  const db = await createTestDb();
  const { rows } = await db.query(`
    select c.relname from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
  assert.deepEqual(rows.map((r) => r.relname), []);
});

test('no foreign key points to a missing table', async () => {
  const db = await createTestDb();
  const { rows } = await db.query(`
    select conname from pg_constraint
    where contype = 'f' and connamespace = 'public'::regnamespace
      and not exists (select 1 from pg_class c where c.oid = confrelid)`);
  assert.deepEqual(rows, []);
});
