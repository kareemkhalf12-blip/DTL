import { listBoardMembers, createBoardMember, updateBoardMember, deleteBoardMember } from './data/board-members.js';
import { escapeHtml } from './lib/escape.js';

// Rendered for Super Admin only (RLS enforces the same rule).
export async function renderBoardAdmin() {
  const panel = document.getElementById('board-admin');
  panel.hidden = false;

  panel.innerHTML = `
    <h3>إدارة أعضاء المجلس</h3>
    <form id="board-form" class="admin-form">
      <label>الاسم <input name="fullName" required></label>
      <label>المنصب <input name="title"></label>
      <label>رابط الصورة <input name="imageUrl" type="url" placeholder="https://..."></label>
      <label>الترتيب <input name="sortOrder" type="number" value="0"></label>
      <label>السنة <input name="year" type="number" min="2000" required></label>
      <button class="btn-primary" type="submit">إضافة</button>
    </form>
    <div id="board-notice" class="notice" hidden></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الاسم</th><th>المنصب</th><th>السنة</th><th>الترتيب</th><th>القرار</th></tr></thead>
        <tbody id="board-rows"></tbody>
      </table>
    </div>
    <p id="board-empty" class="muted" hidden>لا يوجد أعضاء مجلس</p>`;

  const form = document.getElementById('board-form');
  const rowsBody = document.getElementById('board-rows');
  const notice = document.getElementById('board-notice');
  const empty = document.getElementById('board-empty');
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
      const members = await listBoardMembers();
      empty.hidden = members.length > 0;
      for (const member of members) {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${escapeHtml(member.full_name)}</td>
          <td>${escapeHtml(member.title ?? '—')}</td>
          <td>${escapeHtml(member.year ?? '—')}</td>
          <td>${escapeHtml(member.sort_order)}</td>
          <td>
            <button class="btn-small btn-edit" data-id="${escapeHtml(member.id)}">تعديل</button>
            <button class="btn-small btn-delete" data-id="${escapeHtml(member.id)}">حذف</button>
          </td>`;
        row.dataset.member = JSON.stringify(member);
        rowsBody.appendChild(row);
      }
    } catch {
      showNotice('تعذر تحميل أعضاء المجلس');
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const payload = {
      fullName: String(data.get('fullName') ?? '').trim(),
      title: String(data.get('title') ?? '').trim(),
      imageUrl: String(data.get('imageUrl') ?? '').trim(),
      sortOrder: Number(data.get('sortOrder') ?? 0),
      year: Number(data.get('year')) || null
    };
    if (!payload.fullName || !payload.year) {
      showNotice('الاسم والسنة مطلوبان');
      return;
    }
    try {
      if (editingId) {
        await updateBoardMember(editingId, payload);
      } else {
        await createBoardMember(payload);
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
    const member = JSON.parse(button.closest('tr').dataset.member);
    if (button.classList.contains('btn-edit')) {
      editingId = member.id;
      form.fullName.value = member.full_name;
      form.title.value = member.title ?? '';
      form.imageUrl.value = member.image_url ?? '';
      form.sortOrder.value = member.sort_order;
      form.year.value = member.year ?? '';
      form.querySelector('button[type="submit"]').textContent = 'تحديث';
      form.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (!window.confirm('حذف عضو المجلس؟')) return;
    try {
      await deleteBoardMember(member.id);
      showNotice('تم الحذف', 'success');
      await load();
    } catch {
      showNotice('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  await load();
}
