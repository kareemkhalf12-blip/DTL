import { supabase } from './supabase-client.js';
import { listActivities, listActivitiesByBranch, createActivity, updateActivity, deleteActivity } from './data/activities.js';
import { escapeHtml } from './lib/escape.js';

// Rendered for HR supervisors (own branch) and Super Admin (any branch).
export async function renderActivitiesAdmin(profile) {
  const panel = document.getElementById('activities-admin');
  panel.hidden = false;
  const isSuper = profile.role === 'super_admin';

  let branches = [];
  if (isSuper) {
    const { data } = await supabase.from('branches').select('id, name').order('is_main', { ascending: false });
    branches = data ?? [];
  }
  const branchOptions = branches
    .map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`)
    .join('');

  panel.innerHTML = `
    <h3>إدارة معرض الأنشطة والفعاليات</h3>
    <form id="activity-form" class="admin-form">
      <label>العنوان <input name="title" required></label>
      <label>الوصف <textarea name="description" rows="3"></textarea></label>
      <label>الفئة
        <select name="category">
          <option>قوافل</option>
          <option>حملات توعية</option>
          <option>إنجازات الأطباء</option>
        </select>
      </label>
      <label>رابط الصورة <input name="imageUrl" type="url" placeholder="https://..."></label>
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
    <p id="activities-admin-empty" class="muted" hidden>لا توجد أنشطة</p>`;

  const form = document.getElementById('activity-form');
  const rowsBody = document.getElementById('activity-rows');
  const notice = document.getElementById('activity-admin-notice');
  const empty = document.getElementById('activities-admin-empty');
  let editingId = null;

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
      const activities = isSuper ? await listActivities() : await listActivitiesByBranch(profile.branch_id);
      empty.hidden = activities.length > 0;
      for (const activity of activities) {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${escapeHtml(activity.title)}</td>
          <td>${escapeHtml(activity.category)}</td>
          <td>${escapeHtml(activity.branches?.name ?? '—')}</td>
          <td>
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

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const payload = {
      title: String(data.get('title') ?? '').trim(),
      description: String(data.get('description') ?? '').trim(),
      category: String(data.get('category') ?? ''),
      imageUrl: String(data.get('imageUrl') ?? '').trim(),
      branchId: isSuper ? String(data.get('branchId') ?? '') : profile.branch_id
    };
    if (!payload.title || !payload.branchId) {
      showNotice('العنوان والفرع مطلوبان');
      return;
    }
    try {
      if (editingId) {
        await updateActivity(editingId, payload);
      } else {
        await createActivity(payload);
      }
      resetForm();
      showNotice('تم الحفظ', 'success');
      await load();
    } catch {
      showNotice('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  rowsBody.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    const activity = JSON.parse(button.closest('tr').dataset.activity);
    if (button.classList.contains('btn-edit')) {
      editingId = activity.id;
      form.title.value = activity.title;
      form.description.value = activity.description ?? '';
      form.category.value = activity.category;
      form.imageUrl.value = activity.image_url ?? '';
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
    } catch {
      showNotice('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  await load();
}
