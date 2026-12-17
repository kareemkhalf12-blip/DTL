import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers.mjs';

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
