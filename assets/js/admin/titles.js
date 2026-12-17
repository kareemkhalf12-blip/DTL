import { supabase } from '../supabase-client.js';
import { listTitles, createTitle, updateTitle, deleteTitle } from '../data/titles.js';
import { renderCommitteeCard } from '../lib/render.js';
import { escapeHtml } from '../lib/escape.js';

export async function renderTitles() {
  const panel = document.getElementById('tab-titles');
  panel.innerHTML = `
    <h3 class="panel-title">الأقسام</h3>
    <p class="muted">اللجان السبعة + فريق الصيدلة في كل فرع</p>
    <div id="departments"></div>

    <h3 class="panel-title">المسميات</h3>
    <form id="title-form" class="admin-form">
      <label>المسمى <input name="name" required></label>
      <label>الترتيب <input name="sortOrder" type="number" value="0"></label>
      <button class="btn-primary" type="submit">إضافة</button>
    </form>
    <div id="titles-notice" class="notice" hidden></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>المسمى</th><th>الترتيب</th><th>القرار</th></tr></thead>
        <tbody id="title-rows"></tbody>
      </table>
    </div>
    <p id="titles-empty" class="muted" hidden>لا توجد مسميات</p>`;

  const form = document.getElementById('title-form');
  const rows = document.getElementById('title-rows');
  const notice = document.getElementById('titles-notice');
  const empty = document.getElementById('titles-empty');
  let editingId = null;

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  async function loadDepartments() {
    const [branchesResult, committeesResult] = await Promise.all([
      supabase.from('branches').select('id, name, slug, is_main').order('is_main', { ascending: false }),
      supabase.from('committees').select('id, branch_id, code, kind')
    ]);
    if (branchesResult.error) throw branchesResult.error;
    if (committeesResult.error) throw committeesResult.error;
    document.getElementById('departments').innerHTML = branchesResult.data.map((branch) => `
      <div class="panel branch-block">
        <h3>${escapeHtml(branch.name)}</h3>
        <div class="committee-grid">
          ${committeesResult.data.filter((c) => c.branch_id === branch.id)
            .map((c) => renderCommitteeCard({ branchSlug: branch.slug, code: c.code, kind: c.kind })).join('')}
        </div>
      </div>`).join('');
  }

  async function loadTitles() {
    rows.innerHTML = '';
    try {
      const titles = await listTitles();
      empty.hidden = titles.length > 0;
      for (const title of titles) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${escapeHtml(title.name)}</td>
          <td>${escapeHtml(title.sort_order)}</td>
          <td>
            <button class="btn-small btn-edit" data-id="${escapeHtml(title.id)}">تعديل</button>
            <button class="btn-small btn-delete" data-id="${escapeHtml(title.id)}">حذف</button>
          </td>`;
        tr.dataset.title = JSON.stringify(title);
        rows.appendChild(tr);
      }
    } catch {
      show('تعذر تحميل المسميات');
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const payload = { name: String(data.get('name') ?? '').trim(), sortOrder: Number(data.get('sortOrder') ?? 0) };
    if (!payload.name) return show('المسمى مطلوب');
    try {
      if (editingId) await updateTitle(editingId, payload);
      else await createTitle(payload);
      editingId = null;
      form.reset();
      form.querySelector('button[type="submit"]').textContent = 'إضافة';
      show('تم الحفظ', 'success');
      await loadTitles();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  rows.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    const title = JSON.parse(button.closest('tr').dataset.title);
    if (button.classList.contains('btn-edit')) {
      editingId = title.id;
      form.name.value = title.name;
      form.sortOrder.value = title.sort_order;
      form.querySelector('button[type="submit"]').textContent = 'تحديث';
      return;
    }
    if (!window.confirm('حذف المسمى؟ هيتم حذفه من كل الأعضاء.')) return;
    try {
      await deleteTitle(title.id);
      show('تم الحذف', 'success');
      await loadTitles();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  await Promise.all([loadDepartments(), loadTitles()]);
}
