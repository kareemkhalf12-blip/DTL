import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isApproved, isPending, isSuperAdmin, canApproveMembers,
  canApproveSupervisors, canManageActivities, canManageBoard, canManagePharmacies,
  canManageProjects, canManageCodes, canManageCourses, canManageHrMembers, canReadAllFeedback
} from '../assets/js/lib/permissions.js';

const superAdmin = { id: '1', role: 'super_admin', status: 'active', committee_code: null };
const hrSupervisor = { id: '2', role: 'supervisor', status: 'active', committee_code: 'HR' };
const prSupervisor = { id: '3', role: 'supervisor', status: 'active', committee_code: 'PR' };
const phSupervisor = { id: '4', role: 'supervisor', status: 'active', committee_code: 'Pharmacy' };
const member = { id: '5', role: 'member', status: 'pending', committee_code: 'HR' };

test('status helpers', () => {
  assert.equal(isApproved(superAdmin), true);
  assert.equal(isPending(member), true);
  assert.equal(isApproved(member), false);
});

test('role helpers', () => {
  assert.equal(isSuperAdmin(superAdmin), true);
  assert.equal(isSuperAdmin(hrSupervisor), false);
});

test('approval helpers', () => {
  assert.equal(canApproveMembers(hrSupervisor), true);
  assert.equal(canApproveMembers(prSupervisor), false);
  assert.equal(canApproveMembers(member), false);
  assert.equal(canApproveSupervisors(superAdmin), true);
  assert.equal(canApproveSupervisors(hrSupervisor), false);
});

test('content helpers', () => {
  assert.equal(canManageActivities(hrSupervisor), true);
  assert.equal(canManageActivities(superAdmin), true);
  assert.equal(canManageActivities(prSupervisor), false);
  assert.equal(canManageBoard(superAdmin), true);
  assert.equal(canManageBoard(hrSupervisor), false);
  assert.equal(canManagePharmacies(phSupervisor), true);
  assert.equal(canManagePharmacies(hrSupervisor), false);
  assert.equal(canManageActivities(member), false);
  assert.equal(canManagePharmacies(member), false);
  assert.equal(canManageBoard(member), false);
});

test('HR supervisor helpers', () => {
  assert.equal(canManageProjects(hrSupervisor), true);
  assert.equal(canManageProjects(superAdmin), true);
  assert.equal(canManageProjects(prSupervisor), false);
  assert.equal(canManageCodes(hrSupervisor), true);
  assert.equal(canManageCodes(member), false);
  assert.equal(canManageCourses(hrSupervisor), true);
  assert.equal(canManageCourses(prSupervisor), false);
  assert.equal(canManageHrMembers(hrSupervisor), true);
  assert.equal(canManageHrMembers(prSupervisor), false);
  assert.equal(canReadAllFeedback(hrSupervisor), true);
  assert.equal(canReadAllFeedback(prSupervisor), false);
});
