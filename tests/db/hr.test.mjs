import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, actAs, signupUser, branchIds, committeeId } from './helpers.mjs';

async function setup() {
  const db = await createTestDb();
  const b = await branchIds(db);
  const hrA = await signupUser(db, { fullName: 'HR أ', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: await committeeId(db, b.komhamada, 'HR') });
  const hrB = await signupUser(db, { fullName: 'HR ب', requestedRole: 'supervisor', branchId: b.damanhour, committeeId: await committeeId(db, b.damanhour, 'HR') });
  const memberA = await signupUser(db, { fullName: 'عضو أ', branchId: b.komhamada, committeeId: await committeeId(db, b.komhamada, 'PR') });
  const memberB = await signupUser(db, { fullName: 'عضو ب', branchId: b.damanhour, committeeId: await committeeId(db, b.damanhour, 'PR') });
  const hrMember = await signupUser(db, { fullName: 'عضو HR', branchId: b.komhamada, committeeId: await committeeId(db, b.komhamada, 'HR') });
  const superAdmin = await signupUser(db, { fullName: 'سوبر' });
  await db.exec(`update profiles set role='super_admin', status='active' where id='${superAdmin}'`);
  await db.exec(`update profiles set status='active' where id in ('${hrA}','${hrB}','${memberA}','${memberB}','${hrMember}')`);
  return { db, b, hrA, hrB, memberA, memberB, hrMember, superAdmin };
}

test('invite codes: validated, assigned and consumed', async () => {
  const { db, b, hrA } = await setup();
  const prDam = await committeeId(db, b.damanhour, 'PR');
  await actAs(db, hrA);
  await db.query(`insert into invite_codes (committee_id, target_role, code, max_uses, expires_at)
    values ($1, 'supervisor', 'ABC123', 1, now() + interval '1 day')`, [prDam]);

  const s1 = await signupUser(db, { requestedRole: 'supervisor', code: 'ABC123' });
  const p1 = await db.query('select role, status, branch_id, committee_id from profiles where id=$1', [s1]);
  assert.equal(p1.rows[0].role, 'supervisor');
  assert.equal(p1.rows[0].status, 'active', 'valid code activates immediately');
  assert.equal(p1.rows[0].branch_id, b.damanhour);
  assert.equal(p1.rows[0].committee_id, prDam);
  assert.equal((await db.query(`select used_count from invite_codes where code='ABC123'`)).rows[0].used_count, 1);

  await assert.rejects(signupUser(db, { requestedRole: 'supervisor', code: 'ABC123' }), /كود/);
  await assert.rejects(signupUser(db, { requestedRole: 'supervisor', code: 'NOPE' }), /كود/);
});

test('invite codes: expired and role-mismatched codes are rejected', async () => {
  const { db, b, hrA } = await setup();
  const hrKom = await committeeId(db, b.komhamada, 'HR');
  await actAs(db, hrA);
  await db.query(`insert into invite_codes (committee_id, target_role, code, max_uses, expires_at)
    values ($1, 'member', 'EXP1', 5, now() - interval '1 day')`, [hrKom]);
  await db.query(`insert into invite_codes (committee_id, target_role, code, max_uses)
    values ($1, 'member', 'MEM1', 2)`, [hrKom]);

  await assert.rejects(signupUser(db, { code: 'EXP1' }), /كود/);
  await assert.rejects(signupUser(db, { requestedRole: 'supervisor', code: 'MEM1' }), /كود/);

  const m = await signupUser(db, { code: 'MEM1' });
  const p = await db.query('select status, committee_id from profiles where id=$1', [m]);
  assert.equal(p.rows[0].status, 'active');
  assert.equal(p.rows[0].committee_id, hrKom);
});

test('HR reads feedback from every branch', async () => {
  const { db, hrA, memberA, memberB } = await setup();
  await actAs(db, memberA);
  await db.query(`insert into feedback (message) values ('شكوى أ')`);
  await actAs(db, memberB);
  await db.query(`insert into feedback (message) values ('شكوى ب')`);
  await actAs(db, hrA);
  assert.equal((await db.query('select id from feedback')).rows.length, 2);
});

test('HR manages projects like a super admin', async () => {
  const { db, hrA } = await setup();
  await actAs(db, hrA);
  const p = await db.query(`insert into projects (title) values ('مشروع HR') returning id`);
  assert.equal(p.rows.length, 1);
  await db.query(`insert into project_media (project_id, kind, url) values ($1,'image','https://x/y.jpg')`, [p.rows[0].id]);
  await db.query(`insert into project_members (project_id, profile_id, role_title) values ($1,$2,'قائد')`, [p.rows[0].id, hrA]);
});

test('HR freezes and deletes members of its own branch only', async () => {
  const { db, hrA, memberA, memberB } = await setup();
  await actAs(db, hrA);
  assert.ok((await db.query('select id from profiles')).rows.length >= 5, 'HR reads all profiles for project assignment');
  assert.equal((await db.query(`update profiles set status='suspended' where id=$1 returning id`, [memberA])).rows.length, 1);
  assert.equal((await db.query(`update profiles set status='suspended' where id=$1 returning id`, [memberB])).rows.length, 0);
  assert.equal((await db.query(`delete from profiles where id=$1 returning id`, [memberB])).rows.length, 0);
  assert.equal((await db.query(`delete from profiles where id=$1 returning id`, [memberA])).rows.length, 1);
});

test('courses are readable by branch members but written only by HR', async () => {
  const { db, b, hrA, memberA } = await setup();
  await actAs(db, hrA);
  await db.query(`insert into courses (title, branch_id, published) values ('كورس', $1, true)`, [b.komhamada]);
  await actAs(db, memberA);
  assert.equal((await db.query('select id from courses')).rows.length, 1);
  await assert.rejects(db.query(`insert into courses (title) values ('x')`), /row-level security/);
});

test('HR files: HR members upload, HR supervisors and super admin read', async () => {
  const { db, hrA, hrMember, memberA, superAdmin } = await setup();
  await actAs(db, memberA);
  await assert.rejects(
    db.query(`insert into hr_files (title, department, file_type, url) values ('f','HR','pdf','https://x/f.pdf')`),
    /row-level security/
  );
  await actAs(db, hrMember);
  const f = await db.query(`insert into hr_files (title, department, file_type, url) values ('f','HR','pdf','https://x/f.pdf') returning profile_id`);
  assert.equal(f.rows[0].profile_id, hrMember);
  await actAs(db, hrA);
  assert.equal((await db.query('select id from hr_files')).rows.length, 1);
  await actAs(db, superAdmin);
  assert.equal((await db.query('select id from hr_files')).rows.length, 1);
});

test('HR files are readable only by the own-branch HR supervisor', async () => {
  const { db, hrA, hrB, hrMember } = await setup();
  await actAs(db, hrMember);
  await db.query(`insert into hr_files (title, file_type, url) values ('f','pdf','hr-files/x.pdf')`);
  await actAs(db, hrA);
  assert.equal((await db.query('select id from hr_files')).rows.length, 1);
  await actAs(db, hrB);
  assert.equal((await db.query('select id from hr_files')).rows.length, 0);
});

test('plain members cannot manage invite codes', async () => {
  const { db, memberA } = await setup();
  await actAs(db, memberA);
  await assert.rejects(
    db.query(`insert into invite_codes (committee_id, target_role, code) values ((select id from committees limit 1), 'member', 'X1')`),
    /permission denied|row-level security/
  );
});

test('suspended members cannot submit feedback', async () => {
  const { db, memberA } = await setup();
  await db.exec(`update profiles set status='suspended' where id='${memberA}'`);
  await actAs(db, memberA);
  await assert.rejects(db.query(`insert into feedback (message) values ('x')`), /row-level security/);
});

test('activity sheet: HR writes own branch; the member cannot read it', async () => {
  const { db, hrA, memberA, memberB } = await setup();
  await actAs(db, hrA);
  const entry = await db.query(`insert into member_activity_sheet (profile_id, title, notes) values ($1,'نشاط','ملاحظة') returning id`, [memberA]);
  assert.equal(entry.rows.length, 1);
  await assert.rejects(db.query(`insert into member_activity_sheet (profile_id, title) values ($1,'x')`, [memberB]), /row-level security/);
  await actAs(db, memberA);
  assert.equal((await db.query('select id from member_activity_sheet')).rows.length, 0, 'internal HR notes');
});
