import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, actAs, signupUser, branchIds, committeeId } from './helpers.mjs';

async function setup() {
  const db = await createTestDb();
  const b = await branchIds(db);
  const cHrKom = await committeeId(db, b.komhamada, 'HR');
  const cHrDam = await committeeId(db, b.damanhour, 'HR');
  const hrA = await signupUser(db, { fullName: 'HR أ', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: cHrKom });
  const hrB = await signupUser(db, { fullName: 'HR ب', requestedRole: 'supervisor', branchId: b.damanhour, committeeId: cHrDam });
  const memberA = await signupUser(db, { fullName: 'عضو أ', branchId: b.komhamada, committeeId: cHrKom });
  const memberDam = await signupUser(db, { fullName: 'عضو د', branchId: b.damanhour, committeeId: cHrDam });
  await db.exec(`update profiles set status='active' where id in ('${hrA}','${hrB}','${memberA}','${memberDam}')`);
  return { db, b, hrA, hrB, memberA, memberDam };
}

test('members see only published courses of their branch', async () => {
  const { db, b, hrA, hrB, memberA, memberDam } = await setup();
  await actAs(db, hrA);
  const pub = await db.query(`insert into courses (title, branch_id, published, status) values ('كورس منشور', $1, true, 'ongoing') returning id`, [b.komhamada]);
  await db.query(`insert into courses (title, branch_id, published) values ('كورس مسودة', $1, false)`, [b.komhamada]);
  assert.equal(pub.rows.length, 1);
  await actAs(db, hrB);
  await db.query(`insert into courses (title, branch_id, published) values ('كورس دمنهور', $1, true)`, [b.damanhour]);

  await actAs(db, memberA);
  const seen = await db.query('select title from courses');
  assert.deepEqual(seen.rows.map((r) => r.title), ['كورس منشور']);

  await actAs(db, memberDam);
  assert.deepEqual((await db.query('select title from courses')).rows.map((r) => r.title), ['كورس دمنهور']);
});

test('members cannot modify courses; HR of the branch can', async () => {
  const { db, b, hrA, hrB, memberA } = await setup();
  await actAs(db, hrA);
  const course = await db.query(`insert into courses (title, branch_id) values ('كورس', $1) returning id`, [b.komhamada]);

  await actAs(db, memberA);
  await assert.rejects(db.query(`insert into courses (title, branch_id) values ('x', $1)`, [b.komhamada]), /row-level security/);
  assert.equal((await db.query(`update courses set title='hack' where id=$1 returning id`, [course.rows[0].id])).rows.length, 0);
  assert.equal((await db.query(`delete from courses where id=$1 returning id`, [course.rows[0].id])).rows.length, 0);

  await actAs(db, hrB);
  assert.equal((await db.query(`update courses set title='hack' where id=$1 returning id`, [course.rows[0].id])).rows.length, 0, 'other branch cannot edit');

  await actAs(db, hrA);
  assert.equal((await db.query(`update courses set published=true where id=$1 returning id`, [course.rows[0].id])).rows.length, 1);
});
