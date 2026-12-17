import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers.mjs';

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

test('discount members table preserves legacy ids', async () => {
  const db = await createTestDb();
  const { rows } = await db.query(`select to_regclass('public.discount_members') as t, to_regclass('public.discount_offers') as o`);
  assert.ok(rows[0].t);
  assert.ok(rows[0].o);
  await db.exec(`insert into discount_members (legacy_id, full_name, family_members) values (1, 'أحمد', array['أ','ب'])`);
  await assert.rejects(
    db.exec(`insert into discount_members (legacy_id, full_name) values (1, 'مكرر')`),
    /duplicate key/
  );
});

test('seed has both branches and 8 committees per branch', async () => {
  const db = await createTestDb();
  const branches = (await db.query('select name, slug, is_main from branches order by slug')).rows;
  assert.deepEqual(branches.map(b => b.name), ['دمنهور', 'كوم حمادة']);
  assert.equal(branches.find(b => b.slug === 'komhamada').is_main, true);
  assert.equal(branches.find(b => b.slug === 'damanhour').is_main, false);
  const committees = (await db.query('select branch_id, code, kind from committees')).rows;
  assert.equal(committees.length, 16);
  for (const code of ['HR', 'PR', 'FR', 'OC', 'MB', 'Marketing', 'PC']) {
    assert.equal(committees.filter(c => c.code === code).length, 2, `${code} in both branches`);
  }
  const pharmacy = committees.filter(c => c.kind === 'pharmacy');
  assert.equal(pharmacy.length, 2);
  assert.ok(pharmacy.every(c => c.code === 'Pharmacy'));
});
