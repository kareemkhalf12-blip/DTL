import {
  listBoardMembersByYear, listBoardYears, createBoardMember, updateBoardMember, deleteBoardMember
} from '../data/board-members.js';
import { uploadMedia } from '../data/storage.js';
import { escapeHtml } from '../lib/escape.js';
import { labelFileInputs } from '../lib/file-input.js';

export async function renderBoard() {
  const panel = document.getElementById('tab-board');
  panel.innerHTML = `
    <h3 class="panel-title">مجلس الإدارة السنوي</h3>
    <label class="search-box">السنة <select id="board-year"></select></label>

    <form id="board-form" class="admin-form">
      <label>الاسم <input name="fullName" required></label>
      <label>المنصب <input name="title"></label>
      <label>رابط الصورة <input name="imageUrl" type="url" placeholder="https://..."></label>
      <label>أو ملف صورة <input name="file" type="file" accept="image/*"></label>
      <label>الترتيب <input name="sortOrder" type="number" value="0"></label>
      <label>السنة <input name="year" type="number" min="2000" required></label>
      <button class="btn-primary" type="submit">إضافة</button>
    </form>
    <div id="board-notice" class="notice" hidden></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الاسم</th><th>المنصب</th><th>الترتيب</th><th>القرار</th></tr></thead>
        <tbody id="board-rows"></tbody>
      </table>
    </div>
    <p id="board-empty" class="muted" hidden>لا يوجد أعضاء مجلس لهذه السنة</p>`;

  labelFileInputs(panel);

  const form = document.getElementById('board-form');
  const yearSelect = document.getElementById('board-year');
  const rowsBody = document.getElementById('board-rows');
  const notice = document.getElementById('board-notice');
  const empty = document.getElementById('board-empty');
  let editingId = null;

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  async function loadYears() {
    const years = await listBoardYears();
    yearSelect.innerHTML = years.length
      ? years.map((y) => `<option value="${y}">${y}</option>`).join('')
      : '<option value="">لا توجد سنوات</option>';
  }

  async function loadRows() {
    rowsBody.innerHTML = '';
    if (!yearSelect.value) {
      empty.hidden = false;
      return;
    }
    try {
      const members = await listBoardMembersByYear(Number(yearSelect.value));
      empty.hidden = members.length > 0;
      for (const member of members) {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${escapeHtml(member.full_name)}</td>
          <td>${escapeHtml(member.title ?? '—')}</td>
          <td>${escapeHtml(member.sort_order)}</td>
          <td>
            <button class="btn-small btn-edit" data-id="${escapeHtml(member.id)}">تعديل</button>
            <button class="btn-small btn-delete" data-id="${escapeHtml(member.id)}">حذف</button>
          </td>`;
        row.dataset.member = JSON.stringify(member);
        rowsBody.appendChild(row);
      }
    } catch {
      show('تعذر تحميل أعضاء المجلس');
    }
  }

  yearSelect.addEventListener('change', loadRows);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const file = data.get('file');
    let imageUrl = String(data.get('imageUrl') ?? '').trim();
    const year = Number(data.get('year'));
    const payload = {
      fullName: String(data.get('fullName') ?? '').trim(),
      title: String(data.get('title') ?? '').trim(),
      imageUrl,
      sortOrder: Number(data.get('sortOrder') ?? 0),
      year
    };
    if (!payload.fullName || !year) return show('الاسم والسنة مطلوبان');
    try {
      if (file && file.size) {
        imageUrl = await uploadMedia(file, `board/${year}/${Date.now()}-${file.name}`);
        payload.imageUrl = imageUrl;
      }
      if (editingId) await updateBoardMember(editingId, payload);
      else await createBoardMember(payload);
      editingId = null;
      form.reset();
      form.querySelector('button[type="submit"]').textContent = 'إضافة';
      await loadYears();
      yearSelect.value = String(year);
      await loadRows();
      show('تم الحفظ', 'success');
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  rowsBody.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    const member = JSON.parse(button.closest('tr').dataset.member);
    if (button.classList.contains('btn-edit')) {
      editingId = member.id;
      form.fullName.value = member.full_name;
      form.title.value = member.title ?? '';
      form.imageUrl.value = member.image_url ?? '';
      form.sortOrder.value = member.sort_order;
      form.year.value = member.year ?? yearSelect.value;
      form.querySelector('button[type="submit"]').textContent = 'تحديث';
      form.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (!window.confirm('حذف عضو المجلس؟')) return;
    try {
      await deleteBoardMember(member.id);
      await loadYears();
      await loadRows();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  try {
    await loadYears();
    await loadRows();
  } catch {
    show('تعذر تحميل مجلس الإدارة');
  }
}
