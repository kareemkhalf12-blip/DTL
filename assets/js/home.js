import { isConfigured } from './supabase-client.js';
import { listActivities } from './data/activities.js';
import { listBoardMembers } from './data/board-members.js';
import { listPharmacies } from './data/pharmacies.js';
import { listBranches } from './data/branches.js';
import { renderActivityCard, renderBoardMemberCard, renderPharmacyCard, renderBranchCard } from './lib/render.js';
import { latestBoardYear } from './lib/board.js';
import { subscribeToTable } from './lib/realtime.js';

const EMPTY_ACTIVITIES = '<div class="card">لا توجد أنشطة منشورة بعد</div>';
const EMPTY_BOARD = '<div class="card">لا يوجد أعضاء مجلس منشورون بعد</div>';
const EMPTY_PHARMACIES = '<div class="card">لا توجد صيدليات منشورة بعد</div>';

async function loadActivities() {
  const container = document.getElementById('activities');
  if (!isConfigured()) {
    container.innerHTML = EMPTY_ACTIVITIES;
    return;
  }
  try {
    const activities = await listActivities();
    container.innerHTML = activities.length
      ? activities.map(renderActivityCard).join('')
      : EMPTY_ACTIVITIES;
  } catch {
    container.innerHTML = '<div class="card">تعذر تحميل الأنشطة</div>';
  }
}

async function loadBoardMembers() {
  const container = document.getElementById('board-members');
  if (!isConfigured()) {
    container.innerHTML = EMPTY_BOARD;
    return;
  }
  try {
    const rows = await listBoardMembers();
    const year = latestBoardYear(rows);
    const shown = year === null ? rows : rows.filter((r) => r.year === year);
    container.innerHTML = shown.length
      ? shown.map(renderBoardMemberCard).join('')
      : EMPTY_BOARD;
  } catch {
    container.innerHTML = '<div class="card">تعذر تحميل أعضاء المجلس</div>';
  }
}

async function loadPharmacies() {
  const container = document.getElementById('pharmacies');
  if (!isConfigured()) {
    container.innerHTML = EMPTY_PHARMACIES;
    return;
  }
  try {
    const pharmacies = await listPharmacies();
    container.innerHTML = pharmacies.length
      ? pharmacies.map(renderPharmacyCard).join('')
      : EMPTY_PHARMACIES;
  } catch {
    container.innerHTML = '<div class="card">تعذر تحميل الصيدليات</div>';
  }
}

async function loadBranches() {
  const container = document.getElementById('branches');
  if (!isConfigured()) return;
  try {
    const branches = await listBranches();
    container.innerHTML = branches.map(renderBranchCard).join('');
  } catch {
    // keep the static fallback below the section
  }
}

loadActivities();
loadBoardMembers();
loadPharmacies();
loadBranches();

// live updates while the page is open
subscribeToTable('activities', loadActivities);
subscribeToTable('board_members', loadBoardMembers);
subscribeToTable('pharmacies', loadPharmacies);
