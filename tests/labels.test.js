import test from 'node:test';
import assert from 'node:assert/strict';
import { membershipLabel, courseStatusLabel } from '../assets/js/lib/labels.js';

test('course status labels', () => {
  assert.equal(courseStatusLabel('upcoming'), 'قادمة');
  assert.equal(courseStatusLabel('ongoing'), 'جارية');
  assert.equal(courseStatusLabel('finished'), 'منتهية');
  assert.equal(courseStatusLabel('other'), 'other');
});

test('membership labels', () => {
  assert.equal(membershipLabel('active'), 'نشط');
  assert.equal(membershipLabel('volunteer'), 'متطوع');
  assert.equal(membershipLabel('suspended'), 'موقوف');
  assert.equal(membershipLabel('alumni'), 'منتهي');
  assert.equal(membershipLabel('weird'), 'weird');
});
