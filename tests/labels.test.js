import test from 'node:test';
import assert from 'node:assert/strict';
import { membershipLabel } from '../assets/js/lib/labels.js';

test('membership labels', () => {
  assert.equal(membershipLabel('active'), 'نشط');
  assert.equal(membershipLabel('volunteer'), 'متطوع');
  assert.equal(membershipLabel('suspended'), 'موقوف');
  assert.equal(membershipLabel('alumni'), 'منتهي');
  assert.equal(membershipLabel('weird'), 'weird');
});
