import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, actAs, actAsAnon, signupUser, branchIds, committeeId } from './helpers.mjs';

async function setup() {
  const db = await createTestDb();
  const b = await branchIds(db);
  const hrA = await signupUser(db, { fullName: 'HR أ', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: await committeeId(db, b.komhamada, 'HR') });
  const hrB = await signupUser(db, { fullName: 'HR ب', requestedRole: 'supervisor', branchId: b.damanhour, committeeId: await committeeId(db, b.damanhour, 'HR') });
  const prA = await signupUser(db, { fullName: 'PR أ', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: await committeeId(db, b.komhamada, 'PR') });
  const memberA = await signupUser(db, { fullName: 'عضو أ', branchId: b.komhamada, committeeId: await committeeId(db, b.komhamada, 'PR') });
  const superAdmin = await signupUser(db, { fullName: 'سوبر' });
  await db.exec(`update profiles set role='super_admin', status='active' where id='${superAdmin}'`);
  await db.exec(`update profiles set status='active' where id in ('${hrA}','${hrB}','${prA}','${memberA}')`);
  const { rows } = await db.query(`insert into titles (name) values ('رئيس') returning id`);
  return { db, b, hrA, hrB, prA, memberA, superAdmin, titleId: rows[0].id };
}

test('members cannot manage titles or their own titles', async () => {
  const { db, memberA, titleId } = await setup();
  await actAs(db, memberA);
  // no DML grant for members on these tables: the server refuses either way
  await assert.rejects(db.query(`insert into titles (name) values ('نائب')`), /permission denied|row-level security/);
  await assert.rejects(db.query(`insert into member_titles (profile_id, title_id) values ($1, $2)`, [memberA, titleId]), /permission denied|row-level security/);
});

test('supervisors cannot manage titles either', async () => {
  const { db, prA, titleId, memberA } = await setup();
  await actAs(db, prA);
  await assert.rejects(db.query(`insert into titles (name) values ('نائب')`), /row-level security/);
  await assert.rejects(db.query(`insert into member_titles (profile_id, title_id) values ($1, $2)`, [memberA, titleId]), /row-level security/);
});

test('project update and delete are super admin only', async () => {
  // (HR supervisors also manage projects - that policy is covered in hr.test.mjs)
  const { db, superAdmin, memberA } = await setup();
  await actAs(db, superAdmin);
  const p = await db.query(`insert into projects (title) values ('مشروع') returning id`);
  const projectId = p.rows[0].id;
  await actAs(db, memberA);
  assert.equal((await db.query(`update projects set title='hack' where id=$1 returning id`, [projectId])).rows.length, 0);
  assert.equal((await db.query(`delete from projects where id=$1 returning id`, [projectId])).rows.length, 0);
  await actAs(db, superAdmin);
  assert.equal((await db.query(`delete from projects where id=$1 returning id`, [projectId])).rows.length, 1);
});

test('feedback delete is super admin only', async () => {
  const { db, memberA, hrA, superAdmin } = await setup();
  await actAs(db, memberA);
  const f = await db.query(`insert into feedback (message) values ('x') returning id`);
  await actAs(db, hrA);
  assert.equal((await db.query(`delete from feedback where id=$1 returning id`, [f.rows[0].id])).rows.length, 0);
  await actAs(db, superAdmin);
  assert.equal((await db.query(`delete from feedback where id=$1 returning id`, [f.rows[0].id])).rows.length, 1);
});

test('membership_status can only be changed by super admin', async () => {
  const { db, memberA, hrA, superAdmin } = await setup();
  await actAs(db, memberA);
  await assert.rejects(db.query(`update profiles set membership_status='suspended' where id=$1`, [memberA]), /غير مسموح/);
  await actAs(db, hrA);
  await assert.rejects(db.query(`update profiles set membership_status='suspended' where id=$1`, [memberA]), /غير مسموح/);
  await actAs(db, superAdmin);
  const res = await db.query(`update profiles set membership_status='suspended' where id=$1 returning id`, [memberA]);
  assert.equal(res.rows.length, 1);
});

test('feedback: members insert their own only; HR reads every branch; others nothing', async () => {
  const { db, hrA, hrB, prA, memberA } = await setup();
  await actAsAnon(db);
  await assert.rejects(db.query(`insert into feedback (message) values ('anon')`), /permission denied|row-level security/);
  await actAs(db, hrA);
  await assert.rejects(db.query(`insert into feedback (message) values ('hr')`), /row-level security/);
  await actAs(db, memberA);
  const ins = await db.query(`insert into feedback (message) values ('شكوى') returning profile_id`);
  assert.equal(ins.rows[0].profile_id, memberA);
  await assert.rejects(db.query(`insert into feedback (profile_id, message) values ($1, 'fake')`, [hrA]), /row-level security/);
  await actAs(db, prA);
  assert.equal((await db.query('select id from feedback')).rows.length, 0);
  await actAs(db, hrA);
  assert.equal((await db.query('select id from feedback')).rows.length, 1);
  await actAs(db, hrB);
  assert.equal((await db.query('select id from feedback')).rows.length, 1, 'HR reads every branch');
});

test('set_member_titles rpc replaces titles atomically and is super admin only', async () => {
  const { db, titleId, memberA, superAdmin } = await setup();
  await actAs(db, memberA);
  await assert.rejects(db.query(`select public.set_member_titles($1, array[$2]::uuid[])`, [memberA, titleId]), /غير مسموح/);

  await actAs(db, superAdmin);
  await db.query(`select public.set_member_titles($1, array[$2]::uuid[])`, [memberA, titleId]);
  let { rows } = await db.query('select title_id from member_titles where profile_id = $1', [memberA]);
  assert.deepEqual(rows.map(r => r.title_id), [titleId]);

  await db.query(`select public.set_member_titles($1, '{}'::uuid[])`, [memberA]);
  ({ rows } = await db.query('select title_id from member_titles where profile_id = $1', [memberA]));
  assert.equal(rows.length, 0);
});

test('activity media: any HR supervisor can manage it (super admin powers)', async () => {
  const { db, b, hrA, hrB, memberA } = await setup();
  await actAs(db, hrA);
  const act = await db.query(`insert into activities (branch_id, title, category) values ($1,'قافلة','قوافل') returning id`, [b.komhamada]);
  const activityId = act.rows[0].id;
  const ins = await db.query(`insert into activity_media (activity_id, kind, url) values ($1,'image','https://x/a.jpg') returning id`, [activityId]);
  assert.equal(ins.rows.length, 1);
  await actAs(db, hrB);
  const other = await db.query(`insert into activity_media (activity_id, kind, url) values ($1,'image','https://x/b.jpg') returning id`, [activityId]);
  assert.equal(other.rows.length, 1, 'HR manages both branches');
  await actAs(db, memberA);
  await assert.rejects(
    db.query(`insert into activity_media (activity_id, kind, url) values ($1,'image','https://x/c.jpg')`, [activityId]),
    /row-level security/
  );
});

test('projects, media and member roles are super admin only', async () => {
  // (HR supervisors also manage projects - that policy is covered in hr.test.mjs)
  const { db, superAdmin, hrA, memberA } = await setup();
  await actAs(db, memberA);
  await assert.rejects(db.query(`insert into projects (title) values ('مشروع')`), /permission denied|row-level security/);
  await actAs(db, superAdmin);
  const p = await db.query(`insert into projects (title) values ('مشروع') returning id`);
  const projectId = p.rows[0].id;
  await db.query(`insert into project_media (project_id, kind, url) values ($1,'image','https://x/y.jpg')`, [projectId]);
  await db.query(`insert into project_members (project_id, profile_id, role_title) values ($1,$2,'قائد')`, [projectId, hrA]);
  const media = await db.query('select id from project_media');
  assert.equal(media.rows.length, 1);
  const roles = await db.query('select role_title from project_members');
  assert.equal(roles.rows[0].role_title, 'قائد');
});
