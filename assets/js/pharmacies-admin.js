import { supabase } from './supabase-client.js';
import { listPharmacies, listPharmaciesByBranch, createPharmacy, updatePharmacy, deletePharmacy } from './data/pharmacies.js';
import { escapeHtml } from './lib/escape.js';

// Rendered for فريق الصيدلة supervisors (own branch) and Super Admin (any branch).
export async function renderPharmaciesAdmin(profile) {
  const panel = document.getElementById('pharmacies-admin');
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
    <h3>إدارة معرض الصيدليات</h3>
    <form id="pharmacy-form" class="admin-form">
      <label>الاسم <input name="name" required></label>
      <label>الوصف <textarea name="description" rows="3"></textarea></label>
      <label>رابط الصورة <input name="imageUrl" type="url" placeholder="https://..."></label>
      <label>الترتيب <input name="sortOrder" type="number" value="0"></label>
      ${isSuper ? `<label>الفرع <select name="branchId">${branchOptions}</select></label>` : ''}
      <button class="btn-primary" type="submit">إضافة</button>
    </form>
    <div id="pharmacy-notice" class="notice" hidden></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الاسم</th><th>الفرع</th><th>الترتيب</th><th>القرار</th></tr></thead>
        <tbody id="pharmacy-rows"></tbody>
      </table>
    </div>
    <p id="pharmacies-admin-empty" class="muted" hidden>لا توجد صيدليات</p>`;

  const form = document.getElementById('pharmacy-form');
  const rowsBody = document.getElementById('pharmacy-rows');
  const notice = document.getElementById('pharmacy-notice');
  const empty = document.getElementById('pharmacies-admin-empty');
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
      const pharmacies = isSuper ? await listPharmacies() : await listPharmaciesByBranch(profile.branch_id);
      empty.hidden = pharmacies.length > 0;
      for (const pharmacy of pharmacies) {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${escapeHtml(pharmacy.name)}</td>
          <td>${escapeHtml(pharmacy.branches?.name ?? '—')}</td>
          <td>${escapeHtml(pharmacy.sort_order)}</td>
          <td>
            <button class="btn-small btn-edit" data-id="${escapeHtml(pharmacy.id)}">تعديل</button>
            <button class="btn-small btn-delete" data-id="${escapeHtml(pharmacy.id)}">حذف</button>
          </td>`;
        row.dataset.pharmacy = JSON.stringify(pharmacy);
        rowsBody.appendChild(row);
      }
    } catch {
      showNotice('تعذر تحميل الصيدليات');
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const payload = {
      name: String(data.get('name') ?? '').trim(),
      description: String(data.get('description') ?? '').trim(),
      imageUrl: String(data.get('imageUrl') ?? '').trim(),
      sortOrder: Number(data.get('sortOrder') ?? 0),
      branchId: isSuper ? String(data.get('branchId') ?? '') : profile.branch_id
    };
    if (!payload.name || !payload.branchId) {
      showNotice('الاسم والفرع مطلوبان');
      return;
    }
    try {
      if (editingId) {
        await updatePharmacy(editingId, payload);
      } else {
        await createPharmacy(payload);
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
    const pharmacy = JSON.parse(button.closest('tr').dataset.pharmacy);
    if (button.classList.contains('btn-edit')) {
      editingId = pharmacy.id;
      form.name.value = pharmacy.name;
      form.description.value = pharmacy.description ?? '';
      form.imageUrl.value = pharmacy.image_url ?? '';
      form.sortOrder.value = pharmacy.sort_order;
      if (isSuper && form.branchId) form.branchId.value = pharmacy.branch_id;
      form.querySelector('button[type="submit"]').textContent = 'تحديث';
      form.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (!window.confirm('حذف الصيدلية؟')) return;
    try {
      await deletePharmacy(pharmacy.id);
      showNotice('تم الحذف', 'success');
      await load();
    } catch {
      showNotice('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  await load();
}
