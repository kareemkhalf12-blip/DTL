import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, actAs, signupUser, branchIds, committeeId } from './helpers.mjs';

async function setup() {
  const db = await createTestDb();
  const b = await branchIds(db);
  const cHr = await committeeId(db, b.komhamada, 'HR');
  const superAdmin = await signupUser(db, { fullName: 'سوبر' });
  const hr = await signupUser(db, { fullName: 'HR', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: cHr });
  const member = await signupUser(db, { fullName: 'عضو', branchId: b.komhamada, committeeId: cHr });
  await db.exec(`update profiles set role='super_admin', status='active' where id='${superAdmin}'`);
  await db.exec(`update profiles set status='active' where id in ('${hr}','${member}')`);
  return { db, b, cHr, superAdmin, hr, member };
}

test('quick access blocks every write until exit', async () => {
  const { db, b, cHr, superAdmin } = await setup();
  await actAs(db, superAdmin);
  await db.query(`select start_quick_access($1, $2, 'supervisor')`, [b.komhamada, cHr]);

  await assert.rejects(db.query(`update contact_settings set email='x@y.z' returning id`), /Read-only view/);
  await assert.rejects(
    db.query(`insert into support_requests (committee_id, title, details) values ($1,'x','y')`, [cHr]),
    /Read-only view/
  );

  await db.query('select end_quick_access()');
  assert.equal((await db.query(`update contact_settings set email='ok@dtl.org' returning id`)).rows.length, 1);
});

test('only Super Admin or HR can open quick access', async () => {
  const { db, b, cHr, member, hr, superAdmin } = await setup();
  await actAs(db, member);
  await assert.rejects(db.query(`select start_quick_access($1, $2, 'member')`, [b.komhamada, cHr]), /غير مسموح/);

  await actAs(db, hr);
  assert.equal((await db.query(`select start_quick_access($1, $2, 'member') as id`, [b.komhamada, cHr])).rows.length, 1);
  await assert.rejects(db.query(`update contact_settings set email='x@y.z' returning id`), /Read-only view/);
  await db.query('select end_quick_access()');

  await actAs(db, superAdmin);
  await db.query(`select start_quick_access($1, $2, 'member')`, [b.komhamada, cHr]);
  assert.equal((await db.query(`select id from quick_access_sessions where ended_at is null`)).rows.length, 1);
  const log = await db.query(`select action from audit_log where action like 'quick_access%' order by created_at`);
  assert.ok(log.rows.some((r) => r.action === 'quick_access_start'));
});

test('starting again closes the previous session', async () => {
  const { db, b, cHr, superAdmin } = await setup();
  await actAs(db, superAdmin);
  await db.query(`select start_quick_access($1, $2, 'supervisor')`, [b.komhamada, cHr]);
  await db.query(`select start_quick_access($1, $2, 'member')`, [b.komhamada, cHr]);
  assert.equal((await db.query('select id from quick_access_sessions where ended_at is null')).rows.length, 1);
});

test('the viewed profile is only readable with an open session', async () => {
  const { db, cHr, member, superAdmin } = await setup();
  await actAs(db, superAdmin);
  await assert.rejects(db.query('select * from quick_access_profile($1)', [member]), /افتح الوصول السريع/);
  await db.query(`select start_quick_access(null, $1, 'member', $2)`, [cHr, member]);
  const { rows } = await db.query('select full_name, committee_code from quick_access_profile($1)', [member]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].committee_code, 'HR');
  await db.query('select end_quick_access()');
  await assert.rejects(db.query('select * from quick_access_profile($1)', [member]), /افتح الوصول السريع/);
});
