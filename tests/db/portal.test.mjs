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
  const memberA = await signupUser(db, { fullName: 'عضو HR أ', branchId: b.komhamada, committeeId: cHrKom });
  const memberB = await signupUser(db, { fullName: 'عضو HR ب', branchId: b.komhamada, committeeId: cHrKom });
  const superAdmin = await signupUser(db, { fullName: 'سوبر' });
  await db.exec(`update profiles set role='super_admin', status='active' where id='${superAdmin}'`);
  await db.exec(`update profiles set status='active' where id in ('${hrA}','${hrB}','${memberA}','${memberB}')`);
  return { db, b, hrA, hrB, memberA, memberB, superAdmin };
}

test('member documents: own only, HR same branch, super admin', async () => {
  const { db, hrA, hrB, memberA, memberB, superAdmin } = await setup();
  await actAs(db, memberA);
  const doc = await db.query(`insert into member_documents (title, url, file_type) values ('cv','member-files/a.pdf','pdf') returning id`);
  const own = await db.query(`insert into member_documents (title, url, file_type) values ('tmp','member-files/b.pdf','pdf') returning id`);
  // unreviewed: the member may delete their own
  assert.equal((await db.query('delete from member_documents where id=$1 returning id', [own.rows[0].id])).rows.length, 1);

  await actAs(db, memberB);
  assert.equal((await db.query('select id from member_documents')).rows.length, 0);
  assert.equal((await db.query(`update member_documents set status='seen' where id=$1 returning id`, [doc.rows[0].id])).rows.length, 0, 'members cannot mark documents');

  await actAs(db, hrB);
  assert.equal((await db.query('select id from member_documents')).rows.length, 0, 'other branch HR sees nothing');

  await actAs(db, hrA);
  assert.equal((await db.query('select id from member_documents')).rows.length, 1);
  await db.query(`update member_documents set status='seen', reviewed_by=$1, reviewed_at=now() where id=$2`, [hrA, doc.rows[0].id]);

  await actAs(db, memberA);
  assert.equal((await db.query('delete from member_documents where id=$1 returning id', [doc.rows[0].id])).rows.length, 0, 'reviewed: only HR removes it');

  await actAs(db, superAdmin);
  assert.equal((await db.query('select id from member_documents')).rows.length, 1);
});

test('member notes and supervisor replies', async () => {
  const { db, hrA, memberA, memberB, superAdmin } = await setup();
  await actAs(db, memberA);
  const note = await db.query(`insert into member_notes (subject, body) values ('موضوع','نص') returning id`);

  await actAs(db, memberB);
  assert.equal((await db.query('select id from member_notes')).rows.length, 0);
  await assert.rejects(db.query(`insert into note_replies (note_id, body) values ($1,'رد')`, [note.rows[0].id]), /row-level security/);

  await actAs(db, hrA);
  await db.query(`insert into note_replies (note_id, body) values ($1,'رد المشرف')`, [note.rows[0].id]);
  assert.equal((await db.query(`select status from member_notes where id=$1`, [note.rows[0].id])).rows[0].status, 'replied');

  await actAs(db, memberA);
  assert.equal((await db.query('select id from note_replies')).rows.length, 1);

  await actAs(db, superAdmin);
  assert.equal((await db.query('select id from member_notes')).rows.length, 1);
});

test('messages: member <-> supervisor of the same branch, super admin oversees', async () => {
  const { db, hrA, memberA, memberB, superAdmin } = await setup();
  await actAs(db, memberA);
  const msg = await db.query(`insert into messages (receiver_id, body) values ($1,'سلام') returning sender_id`, [hrA]);
  assert.equal(msg.rows[0].sender_id, memberA);

  await actAs(db, hrA);
  assert.equal((await db.query('select id from messages')).rows.length, 1);
  await db.query(`update messages set read_at=now() where read_at is null`);

  await actAs(db, memberB);
  assert.equal((await db.query('select id from messages')).rows.length, 0);
  await assert.rejects(db.query(`insert into messages (receiver_id, body) values ($1,'x')`, [memberA]), /row-level security/, 'member to member is not allowed');

  await actAs(db, superAdmin);
  assert.equal((await db.query('select id from messages')).rows.length, 1);
});

test('convoy members and roles: HR assigns, member reads own', async () => {
  const { db, b, hrA, memberA, memberB } = await setup();
  await actAs(db, hrA);
  const act = await db.query(`insert into activities (branch_id, title, category) values ($1,'قافلة','قوافل') returning id`, [b.komhamada]);
  await db.query(`insert into activity_members (activity_id, profile_id, role_title) values ($1,$2,'منظم')`, [act.rows[0].id, memberA]);

  await actAs(db, memberA);
  assert.equal((await db.query('select role_title from activity_members')).rows[0].role_title, 'منظم');
  await assert.rejects(db.query(`insert into activity_members (activity_id, profile_id) values ($1,$2)`, [act.rows[0].id, memberB]), /row-level security/);

  await actAs(db, memberB);
  assert.equal((await db.query('select * from activity_members')).rows.length, 0);
});

test('audit log: written by users, read by super admin only', async () => {
  const { db, memberA, memberB, superAdmin } = await setup();
  await actAs(db, memberA);
  await db.query(`insert into audit_log (action, entity) values ('upload','member_documents')`);
  await actAs(db, memberB);
  assert.equal((await db.query('select id from audit_log')).rows.length, 0);
  await actAs(db, superAdmin);
  assert.equal((await db.query('select id from audit_log')).rows.length, 1);
});

test('member edits own avatar but not guarded fields', async () => {
  const { db, memberA } = await setup();
  await actAs(db, memberA);
  const r = await db.query(`update profiles set avatar_url='https://x/a.png' where id=$1 returning id`, [memberA]);
  assert.equal(r.rows.length, 1);
  await assert.rejects(db.query(`update profiles set role='super_admin' where id=$1`, [memberA]), /غير مسموح/);
});
