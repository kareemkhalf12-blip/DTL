import { listCourses } from './data/courses.js';
import { escapeHtml } from './lib/escape.js';

// Read-only courses list for every committee (members and supervisors).
export async function renderCoursesView() {
  const panel = document.getElementById('courses-panel');
  panel.hidden = false;
  try {
    const courses = await listCourses();
    panel.innerHTML = '<h3>الكورسات</h3>' + (courses.length
      ? courses.map((c) => `
        <div class="feedback-item">
          <div class="feedback-head"><strong>${escapeHtml(c.title)}</strong></div>
          ${c.description ? `<p>${escapeHtml(c.description)}</p>` : ''}
          <div class="row-actions">
            ${c.image_url ? `<a class="btn-small btn-edit" href="${escapeHtml(c.image_url)}" target="_blank" rel="noopener">صورة</a>` : ''}
            ${c.video_url ? `<a class="btn-small btn-edit" href="${escapeHtml(c.video_url)}" target="_blank" rel="noopener">فيديو</a>` : ''}
            ${c.drive_url ? `<a class="btn-small btn-approve" href="${escapeHtml(c.drive_url)}" target="_blank" rel="noopener">درايف</a>` : ''}
          </div>
        </div>`).join('')
      : '<p class="muted">لا توجد كورسات بعد</p>');
  } catch {
    panel.innerHTML = '<p class="muted">تعذر تحميل الكورسات</p>';
  }
}
