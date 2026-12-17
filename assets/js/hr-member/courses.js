import { listCourses } from '../data/courses.js';
import { escapeHtml } from '../lib/escape.js';
import { courseStatusLabel } from '../lib/labels.js';

// Read-only courses list for the member - RLS already hides drafts and other branches.
export async function renderMemberCourses() {
  const panel = document.getElementById('tab-courses');
  panel.innerHTML = `
    <h3 class="panel-title">الكورسات</h3>
    <div class="filter-bar">
      <label>بحث بالعنوان <input id="course-search" type="search" placeholder="اكتب عنوان..."></label>
      <label>الحالة
        <select id="course-status">
          <option value="">كل الحالات</option>
          <option value="upcoming">قادمة</option>
          <option value="ongoing">جارية</option>
          <option value="finished">منتهية</option>
        </select>
      </label>
    </div>
    <div id="course-cards" class="card-grid"></div>
    <dialog id="course-dialog" class="admin-dialog"></dialog>`;

  const cards = document.getElementById('course-cards');
  const search = document.getElementById('course-search');
  const status = document.getElementById('course-status');
  const dialog = document.getElementById('course-dialog');
  let courses = [];

  const renderCards = () => {
    const needle = search.value.trim();
    const filtered = courses.filter((c) =>
      (!needle || c.title.includes(needle)) && (!status.value || c.status === status.value)
    );
    cards.innerHTML = filtered.map((c) => `
      <div class="card">
        ${c.image_url ? `<img class="card-img" src="${escapeHtml(c.image_url)}" alt="${escapeHtml(c.title)}" loading="lazy">` : ''}
        <span class="badge">${escapeHtml(courseStatusLabel(c.status))}</span>
        <h3>${escapeHtml(c.title)}</h3>
        ${c.description ? `<p>${escapeHtml(c.description.slice(0, 120))}</p>` : ''}
        <span class="card-meta">${escapeHtml(c.instructor ?? '')}${c.starts_at ? ` · ${escapeHtml(new Date(c.starts_at).toLocaleDateString('ar-EG'))}` : ''}</span>
        <button type="button" class="btn-small btn-edit course-details" data-id="${escapeHtml(c.id)}">التفاصيل</button>
      </div>`).join('') || '<div class="card">لا توجد كورسات</div>';
  };

  cards.addEventListener('click', (event) => {
    const button = event.target.closest('.course-details');
    if (!button) return;
    const c = courses.find((x) => x.id === button.dataset.id);
    if (!c) return;
    dialog.innerHTML = `
      <h3>${escapeHtml(c.title)}</h3>
      <p>${escapeHtml(c.description ?? '')}</p>
      <p class="muted">الحالة: ${escapeHtml(courseStatusLabel(c.status))}${c.instructor ? ` · المدرب/المنظم: ${escapeHtml(c.instructor)}` : ''}</p>
      ${c.starts_at ? `<p class="muted">الموعد: ${escapeHtml(new Date(c.starts_at).toLocaleString('ar-EG'))}${c.duration ? ` · المدة: ${escapeHtml(c.duration)}` : ''}</p>` : ''}
      ${c.location ? `<p class="muted">المكان: ${escapeHtml(c.location)}</p>` : ''}
      <div class="row-actions">
        ${c.link ? `<a class="btn-small btn-approve" href="${escapeHtml(c.link)}" target="_blank" rel="noopener">رابط الكورس</a>` : ''}
        ${c.video_url ? `<a class="btn-small btn-edit" href="${escapeHtml(c.video_url)}" target="_blank" rel="noopener">فيديو</a>` : ''}
        ${c.drive_url ? `<a class="btn-small btn-edit" href="${escapeHtml(c.drive_url)}" target="_blank" rel="noopener">درايف</a>` : ''}
        ${(c.materials ?? []).map((m, i) => `<a class="btn-small" href="${escapeHtml(m)}" target="_blank" rel="noopener">مادة ${i + 1}</a>`).join('')}
      </div>
      <button type="button" id="close-course-dialog" class="btn-small btn-reject">إغلاق</button>`;
    dialog.showModal();
    document.getElementById('close-course-dialog').addEventListener('click', () => dialog.close());
  });

  search.addEventListener('input', renderCards);
  status.addEventListener('change', renderCards);

  try {
    courses = await listCourses();
    renderCards();
  } catch {
    cards.innerHTML = '<div class="card">تعذر تحميل الكورسات</div>';
  }
}
