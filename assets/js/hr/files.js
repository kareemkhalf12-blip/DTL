import { listHrFiles, fileHref } from '../data/hr-files.js';
import { filterHrFiles } from '../lib/filters.js';
import { escapeHtml } from '../lib/escape.js';

export async function renderHrFiles(containerId = 'tab-files') {
  const panel = document.getElementById(containerId);
  panel.innerHTML = `
    <h3 class="panel-title">مستودع ملفات HR</h3>
    <div class="filter-bar">
      <label>اسم العضو <input id="file-member" type="search" placeholder="اكتب اسم..."></label>
      <label>القسم <select id="file-department"><option value="">كل الأقسام</option></select></label>
      <label>نوع الملف <select id="file-type"><option value="">كل الأنواع</option></select></label>
    </div>
    <div id="files-notice" class="notice" hidden></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>العنوان</th><th>العضو</th><th>القسم</th><th>النوع</th><th>الملف</th><th>التاريخ</th></tr></thead>
        <tbody id="file-rows"></tbody>
      </table>
    </div>
    <p id="files-empty" class="muted" hidden>لا توجد ملفات</p>`;

  const rows = document.getElementById('file-rows');
  const empty = document.getElementById('files-empty');
  const notice = document.getElementById('files-notice');
  const member = document.getElementById('file-member');
  const department = document.getElementById('file-department');
  const fileType = document.getElementById('file-type');

  let files = [];
  let hrefs = new Map();

  function renderRows() {
    const filtered = filterHrFiles(files, {
      memberName: member.value,
      department: department.value,
      fileType: fileType.value
    });
    empty.hidden = filtered.length > 0;
    rows.innerHTML = filtered.map((f) => `
      <tr>
        <td>${escapeHtml(f.title)}</td>
        <td>${escapeHtml(f.profiles?.full_name ?? '—')}</td>
        <td>${escapeHtml(f.department ?? '—')}</td>
        <td>${escapeHtml(f.file_type ?? '—')}</td>
        <td><a href="${escapeHtml(hrefs.get(f.id) ?? '#')}" target="_blank" rel="noopener">فتح الملف</a></td>
        <td>${escapeHtml(new Date(f.created_at).toLocaleDateString('ar-EG'))}</td>
      </tr>`).join('');
  }

  try {
    files = await listHrFiles();
    hrefs = new Map(await Promise.all(files.map(async (f) => [f.id, await fileHref(f.url).catch(() => '#')])));
    const departments = [...new Set(files.map((f) => f.department).filter(Boolean))];
    const types = [...new Set(files.map((f) => f.file_type).filter(Boolean))];
    department.innerHTML += departments.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
    fileType.innerHTML += types.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
    renderRows();
  } catch {
    notice.hidden = false;
    notice.className = 'notice notice-error';
    notice.textContent = 'تعذر تحميل الملفات';
    return;
  }

  for (const el of [member, department, fileType]) {
    el.addEventListener('input', renderRows);
    el.addEventListener('change', renderRows);
  }
}
