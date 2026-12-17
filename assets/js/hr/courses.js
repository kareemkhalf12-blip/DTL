import { listCourses, createCourse, updateCourse, deleteCourse } from '../data/courses.js';
import { uploadMedia } from '../data/storage.js';
import { escapeHtml } from '../lib/escape.js';
import { labelFileInputs } from '../lib/file-input.js';

export async function renderCourses() {
  const panel = document.getElementById('tab-courses');
  panel.innerHTML = `
    <h3 class="panel-title">الكورسات</h3>
    <form id="course-form" class="admin-form">
      <label>العنوان <input name="title" required></label>
      <label>الوصف <textarea name="description" rows="3"></textarea></label>
      <label>رابط صورة <input name="imageUrl" type="url" placeholder="https://..."></label>
      <label>أو ملف صورة <input name="imageFile" type="file" accept="image/*"></label>
      <label>رابط فيديو <input name="videoUrl" type="url" placeholder="https://..."></label>
      <label>أو ملف فيديو <input name="videoFile" type="file" accept="video/*"></label>
      <label>رابط درايف <input name="driveUrl" type="url" placeholder="https://drive.google.com/..."></label>
      <button class="btn-primary" type="submit">إضافة</button>
    </form>
    <div id="courses-notice" class="notice" hidden></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>العنوان</th><th>الوصف</th><th>الدرايف</th><th>القرار</th></tr></thead>
        <tbody id="course-rows"></tbody>
      </table>
    </div>
    <p id="courses-empty" class="muted" hidden>لا توجد كورسات</p>`;

  labelFileInputs(panel);

  const form = document.getElementById('course-form');
  const rows = document.getElementById('course-rows');
  const notice = document.getElementById('courses-notice');
  const empty = document.getElementById('courses-empty');
  let editingId = null;

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  async function load() {
    rows.innerHTML = '';
    try {
      const courses = await listCourses();
      empty.hidden = courses.length > 0;
      for (const c of courses) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${escapeHtml(c.title)}</td>
          <td>${escapeHtml(c.description ?? '—')}</td>
          <td>${c.drive_url ? `<a href="${escapeHtml(c.drive_url)}" target="_blank" rel="noopener">فتح</a>` : '—'}</td>
          <td>
            <button class="btn-small btn-edit course-edit" data-id="${escapeHtml(c.id)}">تعديل</button>
            <button class="btn-small btn-delete course-delete" data-id="${escapeHtml(c.id)}">حذف</button>
          </td>`;
        tr.dataset.course = JSON.stringify(c);
        rows.appendChild(tr);
      }
    } catch {
      show('تعذر تحميل الكورسات');
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const imageFile = data.get('imageFile');
    const videoFile = data.get('videoFile');
    try {
      let imageUrl = String(data.get('imageUrl') ?? '').trim();
      let videoUrl = String(data.get('videoUrl') ?? '').trim();
      if (imageFile && imageFile.size) imageUrl = await uploadMedia(imageFile, `courses/${Date.now()}-${imageFile.name}`);
      if (videoFile && videoFile.size) videoUrl = await uploadMedia(videoFile, `courses/${Date.now()}-${videoFile.name}`);
      const payload = {
        title: String(data.get('title') ?? '').trim(),
        description: String(data.get('description') ?? '').trim(),
        imageUrl,
        videoUrl,
        driveUrl: String(data.get('driveUrl') ?? '').trim()
      };
      if (!payload.title) return show('العنوان مطلوب');
      if (editingId) await updateCourse(editingId, payload);
      else await createCourse(payload);
      editingId = null;
      form.reset();
      form.querySelector('button[type="submit"]').textContent = 'إضافة';
      show('تم الحفظ', 'success');
      await load();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  rows.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    const course = JSON.parse(button.closest('tr').dataset.course);
    if (button.classList.contains('course-edit')) {
      editingId = course.id;
      form.title.value = course.title;
      form.description.value = course.description ?? '';
      form.imageUrl.value = course.image_url ?? '';
      form.videoUrl.value = course.video_url ?? '';
      form.driveUrl.value = course.drive_url ?? '';
      form.querySelector('button[type="submit"]').textContent = 'تحديث';
      form.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (!window.confirm('حذف الكورس؟')) return;
    try {
      await deleteCourse(course.id);
      await load();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  await load();
}
