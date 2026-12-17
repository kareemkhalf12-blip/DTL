import test from 'node:test';
import assert from 'node:assert/strict';
import { filterMembers, filterHrFiles } from '../assets/js/lib/filters.js';

const members = [
  { full_name: 'كريم محمد', role: 'super_admin', status: 'active', branches: { name: 'كوم حمادة' }, committees: { code: 'HR' } },
  { full_name: 'سارة علي', role: 'member', status: 'pending', branches: { name: 'دمنهور' }, committees: { code: 'PR' } },
  { full_name: 'محمد حسن', role: 'supervisor', status: 'active', branches: { name: 'دمنهور' }, committees: { code: 'HR' } }
];

test('no filters returns everything', () => {
  assert.equal(filterMembers(members, {}).length, 3);
});

test('filters by name substring', () => {
  assert.deepEqual(filterMembers(members, { needle: 'سارة' }).map(m => m.full_name), ['سارة علي']);
});

test('filters HR files by member, department and type', () => {
  const files = [
    { profiles: { full_name: 'أحمد' }, department: 'HR', file_type: 'pdf' },
    { profiles: { full_name: 'سارة' }, department: 'HR', file_type: 'doc' },
    { profiles: { full_name: 'أحمد' }, department: 'PR', file_type: 'pdf' }
  ];
  assert.equal(filterHrFiles(files, { memberName: 'أحمد' }).length, 2);
  assert.equal(filterHrFiles(files, { memberName: 'أحمد', department: 'HR' }).length, 1);
  assert.equal(filterHrFiles(files, { fileType: 'pdf' }).length, 2);
  assert.equal(filterHrFiles(files, {}).length, 3);
});

test('filters by branch, committee, role and status together', () => {
  assert.deepEqual(
    filterMembers(members, { branchName: 'دمنهور', committeeCode: 'HR', role: 'supervisor', status: 'active' }).map(m => m.full_name),
    ['محمد حسن']
  );
  assert.equal(filterMembers(members, { branchName: 'دمنهور', committeeCode: 'PR', role: 'supervisor' }).length, 0);
});
