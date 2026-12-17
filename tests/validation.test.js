import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRegistration } from '../assets/js/lib/validation.js';

const committees = [{ id: 'c1', branch_id: 'b1' }, { id: 'c2', branch_id: 'b2' }];
const base = { fullName: 'أحمد', phone: '01000000000', email: 'a@b.com', password: '12345678', role: 'member', branchId: 'b1', committeeId: 'c1', committees };

test('valid registration', () => {
  assert.equal(validateRegistration(base).ok, true);
});

test('required fields', () => {
  for (const field of ['fullName', 'email', 'password', 'branchId', 'committeeId']) {
    const result = validateRegistration({ ...base, [field]: '' });
    assert.equal(result.ok, false, field);
  }
});

test('password minimum 8 and valid email', () => {
  assert.equal(validateRegistration({ ...base, password: '123' }).ok, false);
  assert.equal(validateRegistration({ ...base, email: 'not-an-email' }).ok, false);
});

test('role limited to member or supervisor', () => {
  assert.equal(validateRegistration({ ...base, role: 'super_admin' }).ok, false);
  assert.equal(validateRegistration({ ...base, role: 'supervisor', code: 'ABC123' }).ok, true);
});

test('committee must belong to branch', () => {
  assert.equal(validateRegistration({ ...base, committeeId: 'c2' }).ok, false);
});

test('supervisor registration requires an invite code instead of branch/committee', () => {
  const supervisor = { ...base, role: 'supervisor', branchId: '', committeeId: '' };
  assert.equal(validateRegistration(supervisor).ok, false);
  assert.equal(validateRegistration({ ...supervisor, code: 'ABC123' }).ok, true);
});
