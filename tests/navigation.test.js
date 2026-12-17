import test from 'node:test';
import assert from 'node:assert/strict';
import { safeNext, safeReturn } from '../assets/js/lib/navigation.js';

test('safeReturn allows only committee pages with a plain query', () => {
  assert.equal(safeReturn('committee.html?branch=komhamada&committee=HR'), 'committee.html?branch=komhamada&committee=HR');
  assert.equal(safeReturn('https://evil.example'), 'dashboard.html');
  assert.equal(safeReturn('committee.html?x=//evil'), 'dashboard.html');
  assert.equal(safeReturn('javascript:alert(1)'), 'dashboard.html');
  assert.equal(safeReturn(null), 'dashboard.html');
});

test('allows only known internal pages', () => {
  assert.equal(safeNext('admin.html'), 'admin.html');
  assert.equal(safeNext('committee.html'), 'committee.html');
  assert.equal(safeNext('hr.html'), 'hr.html');
  assert.equal(safeNext('https://evil.example'), 'dashboard.html');
  assert.equal(safeNext('//evil.example'), 'dashboard.html');
  assert.equal(safeNext(null), 'dashboard.html');
});
