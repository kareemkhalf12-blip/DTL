import test from 'node:test';
import assert from 'node:assert/strict';
import { safeNext } from '../assets/js/lib/navigation.js';

test('allows only known internal pages', () => {
  assert.equal(safeNext('admin.html'), 'admin.html');
  assert.equal(safeNext('committee.html'), 'committee.html');
  assert.equal(safeNext('hr.html'), 'hr.html');
  assert.equal(safeNext('https://evil.example'), 'dashboard.html');
  assert.equal(safeNext('//evil.example'), 'dashboard.html');
  assert.equal(safeNext(null), 'dashboard.html');
});
