import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, actAs, actAsAnon, signupUser, branchIds, committeeId } from './helpers.mjs';

async function setup() {
  const db = await createTestDb();
  const b = await branchIds(db);
  const cPh = await committeeId(db, b.komhamada, 'Pharmacy');
  const cPr = await committeeId(db, b.komhamada, 'PR');
  const phSup = await signupUser(db, { fullName: 'صيدلي مشرف', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: cPh });
  const phMem = await signupUser(db, { fullName: 'صيدلي عضو', branchId: b.komhamada, committeeId: cPh });
  const pr = await signupUser(db, { fullName: 'مشرف PR', requestedRole: 'supervisor', branchId: b.komhamada, committeeId: cPr });
  const sa = await signupUser(db, { fullName: 'سوبر' });
  await db.exec(`update profiles set role='super_admin', status='active' where id='${sa}'`);
  await db.exec(`update profiles set status='active' where id in ('${phSup}','${phMem}','${pr}')`);
  return { db, b, cPh, phSup, phMem, pr, sa };
}

test('the pharmacy team (not only the supervisor) manages the gallery', async () => {
  const { db, b, phMem, pr, sa } = await setup();
  await actAs(db, pr);
  await assert.rejects(db.query(`insert into pharmacies (branch_id, name) values ($1,'صيدلية')`, [b.komhamada]), /row-level security|permission denied/);

  await actAs(db, sa);
  await assert.rejects(db.query(`insert into pharmacies (branch_id, name) values ($1,'صيدلية')`, [b.komhamada]), /row-level security|permission denied/);

  await actAs(db, phMem);
  const { rows } = await db.query(`insert into pharmacies (branch_id, name, image_url) values ($1,'صيدلية النور','pharmacies/a.jpg') returning id`, [b.komhamada]);
  assert.equal(rows.length, 1);
  assert.equal((await db.query(`update pharmacies set name='اسم جديد' where id=$1 returning id`, [rows[0].id])).rows.length, 1);
});

test('the pharmacy team owns the medicine sheet, everyone can read it', async () => {
  const { db, phMem, pr } = await setup();
  await actAs(db, pr);
  await assert.rejects(db.query(`insert into medicines (trade_name) values ('دواء')`), /row-level security|permission denied/);

  await actAs(db, phMem);
  const { rows } = await db.query(
    `insert into medicines (trade_name, scientific_name, dosage_form, strength, usage, indications, contraindications, side_effects, warnings, notes)
     values ('دواء أ','مادة','أقراص','500mg','بعد الأكل','صداع','حساسية','غثيان','لا يخلط','ملاحظة') returning id`
  );
  assert.equal(rows.length, 1);
  assert.equal((await db.query(`update medicines set dosage_form='شراب' where id=$1 returning id`, [rows[0].id])).rows.length, 1);

  await actAsAnon(db);
  assert.equal((await db.query(`select id from medicines where trade_name='دواء أ'`)).rows.length, 1, 'public read');
  await assert.rejects(db.query(`insert into medicines (trade_name) values ('z')`), /permission denied|row-level security/);
});

test('a medicine links to its source pharmacy in the gallery', async () => {
  const { db, b, phMem } = await setup();
  await actAs(db, phMem);
  const ph = (await db.query(`insert into pharmacies (branch_id, name) values ($1,'صيدلية') returning id`, [b.komhamada])).rows[0].id;
  await db.query(`insert into medicines (trade_name, pharmacy_id) values ('دواء', $1)`, [ph]);
  await actAsAnon(db);
  assert.equal((await db.query(`select m.trade_name, p.name from medicines m join pharmacies p on p.id=m.pharmacy_id where p.id=$1`, [ph])).rows.length, 1);
});
