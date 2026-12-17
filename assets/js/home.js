import { isConfigured } from './supabase-client.js';
import { listActivities } from './data/activities.js';
import { listBoardMembers } from './data/board-members.js';
import { renderActivityCard, renderBoardMemberCard } from './lib/render.js';

const EMPTY_ACTIVITIES = '<div class="card">لا توجد أنشطة منشورة بعد</div>';
const EMPTY_BOARD = '<div class="card">لا يوجد أعضاء مجلس منشورون بعد</div>';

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
    const members = await listBoardMembers();
    container.innerHTML = members.length
      ? members.map(renderBoardMemberCard).join('')
      : EMPTY_BOARD;
  } catch {
    container.innerHTML = '<div class="card">تعذر تحميل أعضاء المجلس</div>';
  }
}

loadActivities();
loadBoardMembers();
