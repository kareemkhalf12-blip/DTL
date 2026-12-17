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
  const { db, hrA, memberA } = await setup();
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
  const { db, memberA } = await setup();
  await actAs(db, memberA);
  const { rows } = await db.query('select id from profiles');
  assert.deepEqual(rows.map(r => r.id), [memberA]);
});

test('active member also sees only own profile', async () => {
  const { db, memberA } = await setup();
  await db.exec(`update profiles set status='active' where id='${memberA}'`);
  await actAs(db, memberA);
  const { rows } = await db.query('select id from profiles');
  assert.deepEqual(rows.map(r => r.id), [memberA]);
});

test('malformed metadata is rejected cleanly', async () => {
  const { db } = await setup();
  await assert.rejects(
    signupUser(db, { branchId: 'not-a-uuid' }),
    /بيانات الفرع غير صحيحة/
  );
});

test('activity permissions are branch- and committee-scoped', async () => {
  const { db, b, hrA, hrB, prA, memberA } = await setup();
  await actAs(db, hrA);
  let res = await db.query(`insert into activities (branch_id, title, category) values ($1,'قافلة','قوافل') returning id`, [b.komhamada]);
  assert.equal(res.rows.length, 1);
  await assert.rejects(
    db.query(`insert into activities (branch_id, title, category) values ($1,'قافلة ب','قوافل')`, [b.damanhour]),
    /row-level security/
  );
  await actAs(db, hrB);
  res = await db.query(`insert into activities (branch_id, title, category) values ($1,'قافلة ب','قوافل') returning id`, [b.damanhour]);
  assert.equal(res.rows.length, 1);
  await actAs(db, prA);
  await assert.rejects(
    db.query(`insert into activities (branch_id, title, category) values ($1,'PR','قوافل')`, [b.komhamada]),
    /row-level security/
  );
  await actAs(db, memberA);
  await assert.rejects(
    db.query(`insert into activities (branch_id, title, category) values ($1,'عضو','قوافل')`, [b.komhamada]),
    /row-level security/
  );
});

test('pharmacies: only pharmacy supervisors of that branch (or super admin)', async () => {
  const { db, b, phA, hrA, memberA, superAdmin } = await setup();
  await actAs(db, phA);
  let res = await db.query(`insert into pharmacies (branch_id, name) values ($1,'صيدلية') returning id`, [b.komhamada]);
  assert.equal(res.rows.length, 1);
  await actAs(db, hrA);
  await assert.rejects(db.query(`insert into pharmacies (branch_id, name) values ($1,'صيدلية HR')`, [b.komhamada]), /row-level security/);
  await actAs(db, memberA);
  await assert.rejects(db.query(`insert into pharmacies (branch_id, name) values ($1,'صيدلية عضو')`, [b.komhamada]), /row-level security/);
  await actAs(db, superAdmin);
  res = await db.query(`insert into pharmacies (branch_id, name) values ($1,'صيدلية سوبر') returning id`, [b.komhamada]);
  assert.equal(res.rows.length, 1);
});

test('board members: super admin only; public can read', async () => {
  const { db, superAdmin, hrA } = await setup();
  await actAs(db, hrA);
  await assert.rejects(db.query(`insert into board_members (full_name) values ('عضو مجلس')`), /row-level security/);
  await actAs(db, superAdmin);
  const res = await db.query(`insert into board_members (full_name) values ('عضو مجلس') returning id`);
  assert.equal(res.rows.length, 1);
  await actAsAnon(db);
  const { rows } = await db.query('select full_name from board_members');
  assert.equal(rows.length, 1);
});
