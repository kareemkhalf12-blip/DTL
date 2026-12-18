import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, actAs, actAsAnon, signupUser, branchIds, committeeId } from './helpers.mjs';

async function setup() {
  const db = await createTestDb();
  const b = await branchIds(db);
  const cHr = await committeeId(db, b.komhamada, 'HR');
  const cFr = await committeeId(db, b.komhamada, 'FR');
  const hrA = await signupUser(db, { fullName: 'HR أ', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: cHr });
  const frA = await signupUser(db, { fullName: 'FR أ', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: cFr });
  const memberA = await signupUser(db, { fullName: 'عضو أ', branchId: b.komhamada, committeeId: cHr });
  await db.exec(`update profiles set status='active' where id in ('${hrA}','${frA}','${memberA}')`);
  return { db, hrA, frA, memberA };
}

test('anyone can read contact settings; only HR/FR/super admin can edit', async () => {
  const { db, hrA, frA, memberA } = await setup();
  await actAsAnon(db);
  assert.equal((await db.query('select email from contact_settings')).rows.length, 1);

  await actAs(db, memberA);
  assert.equal((await db.query(`update contact_settings set email='x@y.z' returning id`)).rows.length, 0);
  // members are visitors too: they may send a message, but not read or edit settings
  await db.query(`insert into contact_messages (name, contact, message) values ('n','c','m')`);

  await actAs(db, frA);
  assert.equal((await db.query(`update contact_settings set email='fr@dtl.org' returning id`)).rows.length, 1, 'FR supervisor can edit');
  assert.equal((await db.query(`update donation_settings set vodafone_cash='01000000000' returning id`)).rows.length, 1);

  await actAs(db, hrA);
  assert.equal((await db.query(`update contact_settings set email='hr@dtl.org' returning id`)).rows.length, 1);
  assert.equal((await db.query(`update donation_settings set hotline='01111111111' returning id`)).rows.length, 1);
});

test('visitors can send a contact message but only HR/super admin read it', async () => {
  const { db, hrA, memberA } = await setup();
  await actAsAnon(db);
  // no RETURNING: anon may insert but may not read
  await db.query(`insert into contact_messages (name, contact, subject, message) values ('زائر','010','استفسار','مرحبا')`);
  await assert.rejects(db.query('select id from contact_messages'), /permission denied|row-level security/, 'anon cannot read');

  await actAs(db, memberA);
  assert.equal((await db.query('select id from contact_messages')).rows.length, 0);

  await actAs(db, hrA);
  assert.equal((await db.query('select id from contact_messages')).rows.length, 1);
  assert.equal((await db.query(`update contact_messages set status='read' returning id`)).rows.length, 1);
});

test('FR supervisors also see donor messages', async () => {
  const { db, frA } = await setup();
  await actAsAnon(db);
  await db.query(`insert into contact_messages (name, contact, message) values ('متبرع','010','عايز أتبرع')`);
  await actAs(db, frA);
  assert.equal((await db.query('select id from contact_messages')).rows.length, 1);
});
