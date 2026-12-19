import { supabase } from './supabase-client.js';
import { listPharmacies, listPharmaciesByBranch, createPharmacy, updatePharmacy, deletePharmacy } from './data/pharmacies.js';
import { uploadFile } from './data/storage.js';
import {
  FIELDS, listMedicines, createMedicine, updateMedicine, deleteMedicine, pharmacyImageUrl
} from './data/medicines.js';
import { escapeHtml } from './lib/escape.js';

const PAGE_SIZE = 10;

// The pharmacy team's full control over the gallery and the medicine sheet.
// Rendered into the existing #pharmacies-admin panel.
export async function renderPharmacyAdmin(profile) {
  const panel = document.getElementById('pharmacies-admin');
  if (!panel) return;
  panel.hidden = false;

  panel.innerHTML = `
    <h3 class="panel-title">إدارة الصيدليات والأدوية</h3>
    <div class="sub-tabs">
      <button type="button" class="tab-btn active" data-sub="pharmacies">الصيدليات</button>
      <button type="button" class="tab-btn" data-sub="medicines">شيت الدواء</button>
    </div>
    <div id="ph-notice" class="notice" hidden></div>

    <div class="sub-panel" id="sub-pharmacies">
      <form id="pharmacy-form" class="admin-form">
        <input type="hidden" name="id">
        <h4 id="pharmacy-form-title">إضافة صيدلية</h4>
        <label>اسم الصيدلية <input name="name" required maxlength="120"></label>
        <label>الوصف <textarea name="description" rows="2"></textarea></label>
        <label>صورة الصيدلية <input name="image" type="file" accept="image/*"></label>
        <label>الترتيب <input name="sortOrder" type="number" value="0"></label>
        <div class="row-actions">
          <button class="btn-primary" type="submit">حفظ</button>
          <button class="btn-small" type="button" id="pharmacy-cancel" hidden>إلغاء</button>
        </div>
      </form>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>الصورة</th><th>الاسم</th><th>الفرع</th><th>الترتيب</th><th></th></tr></thead>
          <tbody id="pharmacy-rows"></tbody>
        </table>
      </div>
      <p id="pharmacy-empty" class="muted" hidden>لا توجد صيدليات</p>
    </div>

    <div class="sub-panel" id="sub-medicines" hidden>
      <form id="medicine-form" class="admin-form">
        <input type="hidden" name="id">
        <h4 id="medicine-form-title">إضافة دواء</h4>
        <label>الصيدلية المصدر <select name="pharmacyId"><option value="">بدون صيدلية</option></select></label>
        ${FIELDS.map(([name, label]) => name === 'notes' || name === 'indications' || name === 'warnings' || name === 'side_effects' || name === 'contraindications' || name === 'usage'
          ? `<label>${label} <textarea name="${name}" rows="2"></textarea></label>`
          : `<label>${label} <input name="${name}" ${name === 'trade_name' ? 'required' : ''}></label>`).join('')}
        <div class="row-actions">
          <button class="btn-primary" type="submit">حفظ</button>
          <button class="btn-small" type="button" id="medicine-cancel" hidden>إلغاء</button>
        </div>
      </form>

      <div class="filter-bar">
        <label>بحث <input id="med-search" type="search" placeholder="اسم الدواء أو المادة الفعالة أو الاستعمال..."></label>
        <label>الشكل الدوائي <select id="med-form"><option value="">كل الأشكال</option></select></label>
        <label>الترتيب
          <select id="med-sort">
            <option value="name">بالاسم</option>
            <option value="form">بالشكل الدوائي</option>
            <option value="indications">بدواعي الاستعمال</option>
          </select>
        </label>
        <button class="btn-small" type="button" id="med-export"><i class="fa-solid fa-file-csv"></i> تصدير Excel (CSV)</button>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>الدواء</th><th>المادة الفعالة</th><th>الشكل</th><th>التركيز</th><th>دواعي الاستعمال</th><th>الصيدلية</th><th></th></tr></thead>
          <tbody id="medicine-rows"></tbody>
        </table>
      </div>
      <div class="pager">
        <button class="btn-small" type="button" id="med-prev">السابق</button>
        <span id="med-page-info" class="muted"></span>
        <button class="btn-small" type="button" id="med-next">التالي</button>
      </div>
    </div>`;

  const notice = document.getElementById('ph-notice');
  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  // ----- sub tabs -----
  for (const button of panel.querySelectorAll('.sub-tabs .tab-btn')) {
    button.addEventListener('click', () => {
      panel.querySelectorAll('.sub-tabs .tab-btn').forEach((b) => b.classList.toggle('active', b === button));
      document.getElementById('sub-pharmacies').hidden = button.dataset.sub !== 'pharmacies';
      document.getElementById('sub-medicines').hidden = button.dataset.sub !== 'medicines';
    });
  }

  // ================= pharmacies =================
  const pharmacyForm = document.getElementById('pharmacy-form');
  const pharmacyRows = document.getElementById('pharmacy-rows');
  const pharmacyEmpty = document.getElementById('pharmacy-empty');
  let pharmacies = [];

  const resetPharmacy = () => {
    pharmacyForm.reset();
    pharmacyForm.id.value = '';
    document.getElementById('pharmacy-form-title').textContent = 'إضافة صيدلية';
    document.getElementById('pharmacy-cancel').hidden = true;
  };

  const renderPharmacies = () => {
    pharmacyEmpty.hidden = pharmacies.length > 0;
    pharmacyRows.innerHTML = pharmacies.map((p) => `
      <tr>
        <td>${p.image_url
          ? `<img class="discount-thumb" src="${escapeHtml(pharmacyImageUrl(p.image_url))}" alt="${escapeHtml(p.name)}" loading="lazy">`
          : '<span class="discount-thumb discount-thumb-empty"><i class="fa-solid fa-prescription-bottle-medical"></i></span>'}</td>
        <td>${escapeHtml(p.name)}</td>
        <td>${escapeHtml(p.branches?.name ?? '—')}</td>
        <td>${p.sort_order}</td>
        <td>
          <button class="btn-small btn-edit pharmacy-edit" type="button" data-id="${escapeHtml(p.id)}">تعديل</button>
          <button class="btn-small btn-delete pharmacy-delete" type="button" data-id="${escapeHtml(p.id)}">حذف</button>
        </td>
      </tr>`).join('');
  };

  async function loadPharmacies() {
    try {
      pharmacies = profile.role === 'super_admin' ? await listPharmacies() : await listPharmaciesByBranch(profile.branch_id);
      renderPharmacies();
      fillPharmacySelect();
    } catch {
      show('تعذر تحميل الصيدليات');
    }
  }

  pharmacyForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(pharmacyForm);
    const id = String(data.get('id') ?? '');
    const file = data.get('image');
    try {
      let imageUrl = pharmacies.find((p) => p.id === id)?.image_url ?? null;
      if (file?.size) imageUrl = await uploadFile(file, `pharmacies/${Date.now()}-${file.name}`);
      const payload = {
        name: String(data.get('name') ?? '').trim(),
        description: String(data.get('description') ?? '').trim(),
        imageUrl,
        sortOrder: Number(data.get('sortOrder') ?? 0),
        branchId: profile.branch_id
      };
      if (id) await updatePharmacy(id, payload);
      else await createPharmacy(payload);
      resetPharmacy();
      show('تم الحفظ', 'success');
      await loadPharmacies();
    } catch {
      show('تعذر الحفظ - تأكد من صلاحياتك');
    }
  });
  document.getElementById('pharmacy-cancel').addEventListener('click', resetPharmacy);

  pharmacyRows.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    const p = pharmacies.find((x) => x.id === button.dataset.id);
    if (!p) return;
    if (button.classList.contains('pharmacy-edit')) {
      pharmacyForm.id.value = p.id;
      pharmacyForm.name.value = p.name;
      pharmacyForm.description.value = p.description ?? '';
      pharmacyForm.sortOrder.value = p.sort_order;
      document.getElementById('pharmacy-form-title').textContent = 'تعديل صيدلية';
      document.getElementById('pharmacy-cancel').hidden = false;
      pharmacyForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      if (!window.confirm(`حذف ${p.name}؟`)) return;
      try {
        await deletePharmacy(p.id);
        await loadPharmacies();
      } catch {
        show('تعذر الحذف - تأكد من صلاحياتك');
      }
    }
  });

  // ================= medicine sheet =================
  const medicineForm = document.getElementById('medicine-form');
  const medicineRows = document.getElementById('medicine-rows');
  const pharmacySelect = medicineForm.pharmacyId;
  const search = document.getElementById('med-search');
  const formFilter = document.getElementById('med-form');
  const sortSelect = document.getElementById('med-sort');
  const pageInfo = document.getElementById('med-page-info');
  let medicines = [];
  let page = 0;

  function fillPharmacySelect() {
    const current = pharmacySelect.value;
    pharmacySelect.innerHTML = '<option value="">بدون صيدلية</option>'
      + pharmacies.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join('');
    pharmacySelect.value = current;
  }

  const resetMedicine = () => {
    medicineForm.reset();
    medicineForm.id.value = '';
    document.getElementById('medicine-form-title').textContent = 'إضافة دواء';
    document.getElementById('medicine-cancel').hidden = true;
  };

  function filtered() {
    const needle = search.value.trim();
    const form = formFilter.value;
    const rows = medicines.filter((m) =>
      (!form || m.dosage_form === form)
      && (!needle || [m.trade_name, m.scientific_name, m.indications].some((v) => (v ?? '').includes(needle))));
    const key = sortSelect.value;
    return rows.sort((a, b) => String(a[key === 'name' ? 'trade_name' : key] ?? '').localeCompare(String(b[key === 'name' ? 'trade_name' : key] ?? ''), 'ar'));
  }

  function renderMedicines() {
    const rows = filtered();
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    page = Math.min(page, pages - 1);
    const slice = rows.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
    pageInfo.textContent = `صفحة ${page + 1} من ${pages} - ${rows.length} دواء`;
    medicineRows.innerHTML = slice.map((m) => `
      <tr>
        <td>${escapeHtml(m.trade_name)}</td>
        <td>${escapeHtml(m.scientific_name ?? '—')}</td>
        <td>${escapeHtml(m.dosage_form ?? '—')}</td>
        <td>${escapeHtml(m.strength ?? '—')}</td>
        <td class="message-cell">${escapeHtml(m.indications ?? '—')}</td>
        <td>${escapeHtml(m.pharmacies?.name ?? '—')}</td>
        <td>
          <button class="btn-small btn-edit medicine-edit" type="button" data-id="${escapeHtml(m.id)}">تعديل</button>
          <button class="btn-small btn-delete medicine-delete" type="button" data-id="${escapeHtml(m.id)}">حذف</button>
        </td>
      </tr>`).join('') || '<tr><td colspan="7">لا توجد أدوية مسجلة</td></tr>';
  }

  async function loadMedicines() {
    try {
      medicines = await listMedicines();
      const forms = [...new Set(medicines.map((m) => m.dosage_form).filter(Boolean))];
      const current = formFilter.value;
      formFilter.innerHTML = '<option value="">كل الأشكال</option>'
        + forms.map((f) => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`).join('');
      formFilter.value = current;
      renderMedicines();
    } catch {
      show('تعذر تحميل شيت الدواء');
    }
  }

  medicineForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(medicineForm);
    const id = String(data.get('id') ?? '');
    const values = { pharmacyId: String(data.get('pharmacyId') ?? '') };
    for (const [field] of FIELDS) values[field] = String(data.get(field) ?? '').trim();
    if (!values.trade_name) { show('اسم الدواء مطلوب'); return; }
    try {
      if (id) await updateMedicine(id, values);
      else await createMedicine(values);
      resetMedicine();
      show('تم الحفظ', 'success');
      await loadMedicines();
    } catch {
      show('تعذر الحفظ - تأكد من صلاحياتك');
    }
  });
  document.getElementById('medicine-cancel').addEventListener('click', resetMedicine);

  medicineRows.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    const m = medicines.find((x) => x.id === button.dataset.id);
    if (!m) return;
    if (button.classList.contains('medicine-edit')) {
      medicineForm.id.value = m.id;
      medicineForm.pharmacyId.value = m.pharmacy_id ?? '';
      for (const [field] of FIELDS) medicineForm[field].value = m[field] ?? '';
      document.getElementById('medicine-form-title').textContent = 'تعديل دواء';
      document.getElementById('medicine-cancel').hidden = false;
      medicineForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      if (!window.confirm(`حذف ${m.trade_name}؟`)) return;
      try {
        await deleteMedicine(m.id);
        await loadMedicines();
      } catch {
        show('تعذر الحذف - تأكد من صلاحياتك');
      }
    }
  });

  for (const el of [search, formFilter, sortSelect]) {
    el.addEventListener('input', () => { page = 0; renderMedicines(); });
    el.addEventListener('change', () => { page = 0; renderMedicines(); });
  }
  document.getElementById('med-prev').addEventListener('click', () => { if (page > 0) { page -= 1; renderMedicines(); } });
  document.getElementById('med-next').addEventListener('click', () => {
    if ((page + 1) * PAGE_SIZE < filtered().length) { page += 1; renderMedicines(); }
  });

  // Export the whole (filtered) sheet as CSV that Excel opens.
  document.getElementById('med-export').addEventListener('click', () => {
    const head = ['اسم الدواء', ...FIELDS.slice(1).map(([, label]) => label), 'الصيدلية المصدر'];
    const lines = [head, ...filtered().map((m) => [
      m.trade_name, ...FIELDS.slice(1).map(([field]) => m[field] ?? ''), m.pharmacies?.name ?? ''
    ])];
    const csv = '\uFEFF' + lines.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'medicine-sheet.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  });

  await loadPharmacies();
  await loadMedicines();
}
