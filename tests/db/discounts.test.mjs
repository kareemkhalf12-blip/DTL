import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, actAs, actAsAnon, signupUser, branchIds, committeeId } from './helpers.mjs';

async function setup() {
  const db = await createTestDb();
  const b = await branchIds(db);
  const cFr = await committeeId(db, b.komhamada, 'FR');
  const cPr = await committeeId(db, b.komhamada, 'PR');
  const fr = await signupUser(db, { fullName: 'مشرف FR', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: cFr });
  const pr = await signupUser(db, { fullName: 'مشرف PR', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: cPr });
  const sa = await signupUser(db, { fullName: 'سوبر' });
  await db.exec(`update profiles set role='super_admin', status='active' where id='${sa}'`);
  await db.exec(`update profiles set status='active' where id in ('${fr}','${pr}')`);
  return { db, fr, pr, sa };
}

test('only the FR supervisor can write discounts', async () => {
  const { db, fr, pr, sa } = await setup();

  await actAs(db, pr);
  await assert.rejects(db.query(`insert into discount_offers (provider, offer) values ('x','y')`), /row-level security|permission denied/);
  await assert.equal((await db.query(`update discount_offers set provider='z' returning id`)).rows.length, 0);

  // Super Admin may read but not edit the discounts.
  await actAs(db, sa);
  await assert.rejects(db.query(`insert into discount_offers (provider, offer) values ('x','y')`), /row-level security|permission denied/);

  await actAs(db, fr);
  assert.equal((await db.query(`insert into discount_offers (provider, offer, image_url, discount_percent, show_on_home) values ('x','y','img', '10%', true) returning id`)).rows.length, 1);
  assert.equal((await db.query(`insert into discount_members (legacy_id, full_name) values (1,'اسم') returning id`)).rows.length, 1);
  assert.equal((await db.query(`update discount_members set status='inactive' where legacy_id=1 returning id`)).rows.length, 1);
});

test('discounts stay publicly readable and the home list can be filtered', async () => {
  const { db, fr } = await setup();
  await actAs(db, fr);
  await db.query(`insert into discount_offers (provider, offer, show_on_home) values ('ظاهر','عرض', true), ('مخفي','عرض', false)`);

  await actAsAnon(db);
  assert.equal((await db.query(`select id from discount_offers where provider in ('ظاهر','مخفي')`)).rows.length, 2, 'public read');
  assert.equal((await db.query(`select id from discount_offers where provider='ظاهر' and show_on_home and status='active'`)).rows.length, 1, 'home section gets only the chosen ones');
  await assert.rejects(db.query(`insert into discount_offers (provider, offer) values ('z','z')`), /permission denied|row-level security/);
});

test('an FR member cannot edit discounts', async () => {
  const { db } = await setup();
  const b = await branchIds(db);
  const cFr = await committeeId(db, b.komhamada, 'FR');
  const member = await signupUser(db, { fullName: 'عضو FR', branchId: b.komhamada, committeeId: cFr });
  await db.exec(`update profiles set status='active' where id='${member}'`);
  await actAs(db, member);
  await assert.rejects(db.query(`insert into discount_offers (provider, offer) values ('x','y')`), /row-level security|permission denied/);
});
