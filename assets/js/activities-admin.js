import { supabase } from './supabase-client.js';
import {
  listActivities, listActivitiesByBranch, createActivity, updateActivity, deleteActivity,
  addActivityMedia, removeActivityMedia
} from './data/activities.js';
import { uploadMedia } from './data/storage.js';
import { escapeHtml } from './lib/escape.js';
import { labelFileInputs } from './lib/file-input.js';

// Rendered for HR supervisors (own branch) and Super Admin (any branch).
export async function renderActivitiesAdmin(profile, containerId = 'activities-admin') {
  const panel = document.getElementById(containerId);
  panel.hidden = false;
  // HR supervisors manage convoys across both branches like the Super Admin.
  const isSuper = profile.role === 'super_admin' || profile.committee_code === 'HR';

  let branches = [];
  if (isSuper) {
    const { data } = await supabase.from('branches').select('id, name').order('is_main', { ascending: false });
    branches = data ?? [];
  }
  const branchOptions = branches
    .map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`)
    .join('');

  panel.innerHTML = `
    <h3>إدارة القوافل وحملات التوعية</h3>
    <form id="activity-form" class="admin-form">
      <label>العنوان <input name="title" required></label>
      <label>الوصف <textarea name="description" rows="3"></textarea></label>
      <label>الفئة
        <select name="category">
          <option>قوافل</option>
          <option>حملات توعية</option>
        </select>
      </label>
      <label>رابط الصورة <input name="imageUrl" type="url" placeholder="https://..."></label>
      <label>أو رفع صورة من السيرفر <input name="imageFile" type="file" accept="image/*"></label>
      <label>رابط الفيديو <input name="videoUrl" type="url" placeholder="https://..."></label>
      <label>أو رفع فيديو من السيرفر <input name="videoFile" type="file" accept="video/*"></label>
      ${isSuper ? `<label>الفرع <select name="branchId">${branchOptions}</select></label>` : ''}
      <button class="btn-primary" type="submit">إضافة</button>
    </form>
    <div id="activity-admin-notice" class="notice" hidden></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>العنوان</th><th>الفئة</th><th>الفرع</th><th>القرار</th></tr></thead>
        <tbody id="activity-rows"></tbody>
      </table>
    </div>
    <p id="activities-admin-empty" class="muted" hidden>لا توجد أنشطة</p>
    <div id="activity-media-box" class="panel media-manager" hidden></div>`;

  labelFileInputs(panel);

  const form = document.getElementById('activity-form');
  const rowsBody = document.getElementById('activity-rows');
  const notice = document.getElementById('activity-admin-notice');
  const empty = document.getElementById('activities-admin-empty');
  const mediaBox = document.getElementById('activity-media-box');
  let activities = [];
  let editingId = null;
  let mediaActivityId = null;

  const showNotice = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  const resetForm = () => {
    editingId = null;
    form.reset();
    form.querySelector('button[type="submit"]').textContent = 'إضافة';
  };

  async function load() {
    rowsBody.innerHTML = '';
    try {
      activities = isSuper ? await listActivities() : await listActivitiesByBranch(profile.branch_id);
      empty.hidden = activities.length > 0;
      for (const activity of activities) {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${escapeHtml(activity.title)}</td>
          <td>${escapeHtml(activity.category)}</td>
          <td>${escapeHtml(activity.branches?.name ?? '—')}</td>
          <td>
            <button class="btn-small btn-approve" data-media="${escapeHtml(activity.id)}">وسائط</button>
            <button class="btn-small btn-edit" data-id="${escapeHtml(activity.id)}">تعديل</button>
            <button class="btn-small btn-delete" data-id="${escapeHtml(activity.id)}">حذف</button>
          </td>`;
        row.dataset.activity = JSON.stringify(activity);
        rowsBody.appendChild(row);
      }
    } catch {
      showNotice('تعذر تحميل الأنشطة');
    }
  }

  const showMediaNotice = (message, kind = 'error') => {
    const el = document.getElementById('media-notice');
    if (!el) return;
    el.hidden = false;
    el.className = `notice notice-${kind}`;
    el.textContent = message;
  };

  function renderMediaBox(activity) {
    if (!activity) return;
    mediaActivityId = activity.id;
    mediaBox.hidden = false;
    const media = activity.activity_media ?? [];
    mediaBox.innerHTML = `
      <h4>وسائط: ${escapeHtml(activity.title)}</h4>
      <div class="media-list">
        ${media.map((m) => `
          <div class="media-item">
            <span class="badge">${m.kind === 'video' ? 'فيديو' : 'صورة'}</span>
            <a href="${escapeHtml(m.url)}" target="_blank" rel="noopener">${escapeHtml(m.url)}</a>
            <button type="button" class="btn-small btn-delete media-remove" data-id="${escapeHtml(m.id)}">حذف</button>
          </div>`).join('') || '<p class="muted">لا توجد وسائط</p>'}
      </div>
      <form id="media-form" class="admin-form">
        <label>النوع
          <select name="kind"><option value="image">صورة</option><option value="video">فيديو</option></select>
        </label>
        <label>ملف <input name="file" type="file" accept="image/*,video/*"></label>
        <label>أو رابط خارجي <input name="url" type="url" placeholder="https://..."></label>
        <button class="btn-small btn-approve" type="submit">إضافة وسيط</button>
      </form>
      <div id="media-notice" class="notice" hidden></div>`;
    labelFileInputs(mediaBox);

    mediaBox.querySelector('#media-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(event.target);
      const file = data.get('file');
      const kind = String(data.get('kind') ?? 'image');
      let url = String(data.get('url') ?? '').trim();
      try {
        if (file && file.size) url = await uploadMedia(file, `activities/${activity.id}/${Date.now()}-${file.name}`);
        if (!url) return showMediaNotice('اختر ملف أو رابط');
        await addActivityMedia(activity.id, { kind, url });
        await load();
        renderMediaBox(activities.find((a) => a.id === mediaActivityId));
      } catch {
        showMediaNotice('حدث خطأ - تأكد من صلاحياتك');
      }
    });
  }

  mediaBox.addEventListener('click', async (event) => {
    const button = event.target.closest('.media-remove');
    if (!button) return;
    try {
      await removeActivityMedia(button.dataset.id);
      await load();
      renderMediaBox(activities.find((a) => a.id === mediaActivityId));
    } catch {
      showMediaNotice('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const payload = {
      title: String(data.get('title') ?? '').trim(),
      description: String(data.get('description') ?? '').trim(),
      category: String(data.get('category') ?? ''),
      imageUrl: String(data.get('imageUrl') ?? '').trim(),
      videoUrl: String(data.get('videoUrl') ?? '').trim(),
      branchId: isSuper ? String(data.get('branchId') ?? '') : profile.branch_id
    };
    if (!payload.title || !payload.branchId) {
      showNotice('العنوان والفرع مطلوبان');
      return;
    }
    try {
      const imageFile = data.get('imageFile');
      const videoFile = data.get('videoFile');
      if (imageFile && imageFile.size) {
        payload.imageUrl = await uploadMedia(imageFile, `activities/${Date.now()}-${imageFile.name}`);
      }
      if (videoFile && videoFile.size) {
        payload.videoUrl = await uploadMedia(videoFile, `activities/${Date.now()}-${videoFile.name}`);
      }
      if (editingId) {
        await updateActivity(editingId, payload);
      } else {
        await createActivity(payload);
      }
      resetForm();
      showNotice('تم الحفظ', 'success');
      await load();
      document.dispatchEvent(new CustomEvent('admin-data-changed', { detail: 'overview' }));
    } catch {
      showNotice('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  rowsBody.addEventListener('click', async (event) => {
    const mediaButton = event.target.closest('button[data-media]');
    if (mediaButton) {
      renderMediaBox(activities.find((a) => a.id === mediaButton.dataset.media));
      return;
    }
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    const activity = JSON.parse(button.closest('tr').dataset.activity);
    if (button.classList.contains('btn-edit')) {
      editingId = activity.id;
      form.title.value = activity.title;
      form.description.value = activity.description ?? '';
      form.category.value = activity.category;
      form.imageUrl.value = activity.image_url ?? '';
      form.videoUrl.value = activity.video_url ?? '';
      if (isSuper && form.branchId) form.branchId.value = activity.branch_id;
      form.querySelector('button[type="submit"]').textContent = 'تحديث';
      form.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (!window.confirm('حذف النشاط؟')) return;
    try {
      await deleteActivity(activity.id);
      showNotice('تم الحذف', 'success');
      await load();
      document.dispatchEvent(new CustomEvent('admin-data-changed', { detail: 'overview' }));
    } catch {
      showNotice('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  await load();
}
