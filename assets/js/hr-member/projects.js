import { listMyConvoyAssignments } from '../data/activity-members.js';
import { escapeHtml } from '../lib/escape.js';

export async function renderMyConvoys() {
  const panel = document.getElementById('tab-projects');
  panel.innerHTML = '<p class="muted">جارٍ التحميل...</p>';
  try {
    const assignments = await listMyConvoyAssignments();
    panel.innerHTML = `<h3 class="panel-title">مشاريعي (القوافل والحملات)</h3>` + (assignments.length
      ? assignments.map((a) => `
        <div class="feedback-item">
          <div class="feedback-head">
            <strong>${escapeHtml(a.activities?.title ?? '')}</strong>
            <span class="badge">${escapeHtml(a.activities?.category ?? '')}</span>
          </div>
          <p class="muted">${escapeHtml(a.activities?.branches?.name ?? '')} · دوري: ${escapeHtml(a.role_title ?? 'عضو')}</p>
        </div>`).join('')
      : '<p class="muted">لم تشارك في أي قافلة بعد</p>');
  } catch {
    panel.innerHTML = '<p class="muted">تعذر تحميل المشاريع</p>';
  }
}
