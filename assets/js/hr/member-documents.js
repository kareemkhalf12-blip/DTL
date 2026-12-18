import { listMemberDocuments, markDocumentSeen } from '../data/member-documents.js';
import { openFileHref } from '../data/storage.js';
import { escapeHtml } from '../lib/escape.js';

export async function renderMemberDocuments(containerId = 'tab-member-documents') {
  const panel = document.getElementById(containerId);
  panel.innerHTML = `
    <h3 class="panel-title">ملفات الأعضاء</h3>
    <div class="filter-bar">
      <label>اسم العضو <input id="doc-member" type="search" placeholder="اكتب اسم..."></label>
      <label>من تاريخ <input id="doc-date" type="date"></label>
    </div>
    <div id="doc-notice" class="notice" hidden></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>العضو</th><th>العنوان</th><th>النوع</th><th>التاريخ</th><th>الحالة</th><th>القرار</th></tr></thead>
        <tbody id="doc-admin-rows"></tbody>
      </table>
    </div>`;

  const rows = document.getElementById('doc-admin-rows');
  const memberFilter = document.getElementById('doc-member');
  const dateFilter = document.getElementById('doc-date');
  const notice = document.getElementById('doc-notice');
  let docs = [];
  const hrefs = new Map();

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  function renderRows() {
    const name = memberFilter.value.trim();
    const date = dateFilter.value;
    const filtered = docs.filter((d) =>
      (!name || (d.profiles?.full_name ?? '').includes(name))
      && (!date || d.created_at.slice(0, 10) >= date)
    );
    rows.innerHTML = filtered.map((d) => `
      <tr>
        <td>${escapeHtml(d.profiles?.full_name ?? '—')}</td>
        <td>${escapeHtml(d.title)}</td>
        <td>${escapeHtml(d.file_type ?? '—')}</td>
        <td>${escapeHtml(new Date(d.created_at).toLocaleDateString('ar-EG'))}</td>
        <td><span class="badge ${d.status === 'seen' ? 'active' : 'pending'}">${d.status === 'seen' ? 'تم الاطلاع' : 'مرسل'}</span></td>
        <td>
          <a class="btn-small btn-edit" href="${escapeHtml(hrefs.get(d.id) ?? '#')}" target="_blank" rel="noopener">فتح</a>
          ${d.status === 'sent' ? `<button class="btn-small btn-approve doc-seen" type="button" data-id="${escapeHtml(d.id)}">تم الاطلاع</button>` : ''}
        </td>
      </tr>`).join('') || '<tr><td colspan="6">لا توجد ملفات</td></tr>';
  }

  async function load() {
    try {
      docs = await listMemberDocuments();
      for (const d of docs) {
        hrefs.set(d.id, await openFileHref(d.url).catch(() => '#'));
      }
      renderRows();
    } catch {
      show('تعذر تحميل الملفات');
    }
  }

  rows.addEventListener('click', async (event) => {
    const button = event.target.closest('.doc-seen');
    if (!button) return;
    button.disabled = true;
    try {
      await markDocumentSeen(button.dataset.id);
      await load();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
      button.disabled = false;
    }
  });

  memberFilter.addEventListener('input', renderRows);
  dateFilter.addEventListener('change', renderRows);
  await load();
}
