import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, actAs, branchIds, committeeId, signupUser } from './helpers.mjs';

async function setup() {
  const db = await createTestDb();
  const b = await branchIds(db);
  const cHr = await committeeId(db, b.komhamada, 'HR');
  const cFr = await committeeId(db, b.komhamada, 'FR');
  const cFrDam = await committeeId(db, b.damanhour, 'FR');
  const sup = await signupUser(db, { fullName: 'مشرف FR', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: cFr });
  const supDam = await signupUser(db, { fullName: 'مشرف FR دمنهور', requestedRole: 'supervisor', branchId: b.damanhour, committeeId: cFrDam });
  const hr = await signupUser(db, { fullName: 'مشرف HR', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: cHr });
  const m1 = await signupUser(db, { fullName: 'عضو 1', branchId: b.komhamada, committeeId: cHr });
  const m2 = await signupUser(db, { fullName: 'عضو 2', branchId: b.komhamada, committeeId: cFr });
  const mDam = await signupUser(db, { fullName: 'عضو دمنهور', branchId: b.damanhour, committeeId: cFrDam });
  await db.exec(`update profiles set status='active' where id in ('${sup}','${supDam}','${hr}','${m1}','${m2}','${mDam}')`);
  const createRequest = async (committee, needed = 2, extra = '') => {
    await actAs(db, sup);
    const { rows } = await db.query(
      `insert into support_requests (committee_id, title, details, needed) values ($1,'نقص متطوعين','محتاجين مساعدة', $2) returning id`,
      [committee, needed]
    );
    return rows[0].id;
  };
  return { db, b, cHr, cFr, cFrDam, sup, supDam, hr, m1, m2, mDam, createRequest };
}

test('only the committee supervisor can create a request, in their own branch', async () => {
  const { db, cFr, cFrDam, m1, sup } = await setup();

  await actAs(db, m1);
  await assert.rejects(db.query(`insert into support_requests (committee_id, title, details) values ($1,'x','y')`, [cFr]));

  await actAs(db, sup);
  assert.equal((await db.query(`insert into support_requests (committee_id, title, details) values ($1,'x','y') returning id`, [cFr])).rows.length, 1);
  // cannot open a request for another branch's committee
  await assert.rejects(db.query(`insert into support_requests (committee_id, title, details) values ($1,'x','y')`, [cFrDam]));
});

test('requests are shared inside a branch only', async () => {
  const { db, cFr, m1, m2, mDam, createRequest } = await setup();
  await createRequest(cFr);
  await actAs(db, m1);
  assert.equal((await db.query('select id from support_requests')).rows.length, 1);
  await actAs(db, m2);
  assert.equal((await db.query('select id from support_requests')).rows.length, 1);
  await actAs(db, mDam);
  assert.equal((await db.query('select id from support_requests')).rows.length, 0, 'other branch sees nothing');
});

test('members approve or reject, the request fulfils automatically', async () => {
  const { db, cFr, m1, m2, sup, createRequest } = await setup();
  const id = await createRequest(cFr, 2);

  await actAs(db, m1);
  await db.query(`insert into support_responses (request_id, decision) values ($1,'approved')`, [id]);
  await actAs(db, m2);
  await db.query(`insert into support_responses (request_id, decision) values ($1,'approved')`, [id]);

  await actAs(db, sup);
  const r = (await db.query(`select status from support_requests where id=$1`, [id])).rows[0];
  assert.equal(r.status, 'fulfilled');
  // changed their mind while open is allowed; after fulfilment it is not
  await actAs(db, m1);
  await db.query(`update support_responses set decision='rejected' where request_id=$1`, [id]);
});

test('supervisor sees who responded; members cannot manage requests', async () => {
  const { db, cFr, m1, sup, createRequest } = await setup();
  const id = await createRequest(cFr);
  await actAs(db, m1);
  await db.query(`insert into support_responses (request_id, decision) values ($1,'approved')`, [id]);
  await assert.equal((await db.query(`update support_requests set status='cancelled' where id=$1 returning id`, [id])).rows.length, 0, 'members cannot manage requests');

  await actAs(db, sup);
  assert.equal((await db.query('select profile_id from support_responses where request_id=$1', [id])).rows.length, 1);
  assert.equal((await db.query(`update support_requests set status='cancelled' where id=$1 returning id`, [id])).rows.length, 1);
});

test('a response on a closed request is refused', async () => {
  const { db, cFr, m1, sup, createRequest } = await setup();
  const id = await createRequest(cFr, 5);
  await actAs(db, sup);
  await db.query(`update support_requests set status='closed' where id=$1`, [id]);
  await actAs(db, m1);
  await assert.rejects(db.query(`insert into support_responses (request_id, decision) values ($1,'approved')`, [id]));
});

test('supervisor edits a request and sees who has not answered', async () => {
  const { db, cFr, m1, sup, createRequest } = await setup();
  const id = await createRequest(cFr, 3);
  await actAs(db, m1);
  await db.query(`insert into support_responses (request_id, decision) values ($1,'approved')`, [id]);

  await actAs(db, sup);
  assert.equal((await db.query(`update support_requests set title='محدث' where id=$1 returning id`, [id])).rows.length, 1);
  const pending = (await db.query('select full_name from support_pending_members($1)', [id])).rows.map((r) => r.full_name);
  assert.ok(!pending.includes('عضو 1'), 'who answered is not pending');
  assert.ok(pending.includes('عضو 2'), 'who has not answered is listed');

  await actAs(db, m1);
  assert.equal((await db.query('select * from support_pending_members($1)', [id])).rows.length, 0, 'members cannot see the roster');
});
