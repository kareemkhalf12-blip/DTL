import { isConfigured } from './supabase-client.js';
import { listActivities } from './data/activities.js';
import { renderActivityCard } from './lib/render.js';

const EMPTY_ACTIVITIES = '<div class="card">لا توجد أنشطة منشورة بعد</div>';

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

loadActivities();
