import { listMyDocuments, uploadMemberDocument, deleteMemberDocument } from '../data/member-documents.js';
import { logAudit } from '../data/audit.js';
import { escapeHtml } from '../lib/escape.js';
import { labelFileInputs } from '../lib/file-input.js';

const MAX_SIZE = 20 * 1024 * 1024; // 20MB, enforced by the bucket too

export async function renderMyDocuments() {
  const panel = document.getElementById('tab-documents');
  panel.innerHTML = `
    <h3 class="panel-title">مستنداتي</h3>
    <form id="doc-form" class="admin-form">
      <label>العنوان <input name="title" required></label>
      <label>ملاحظة (اختياري) <textarea name="note" rows="2"></textarea></label>
      <label>نوع الملف <input name="fileType" placeholder="pdf / docx / xlsx ..."></label>
      <label>ملف (كل الأنواع - بحد أقصى 20 ميجا) <input name="file" type="file"></label>
      <label>أو رابط خارجي <input name="url" type="url" placeholder="https://..."></label>
      <button class="btn-primary" type="submit">إرسال</button>
    </form>
    <div id="doc-notice" class="notice" hidden></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>العنوان</th><th>التاريخ</th><th>الحالة</th><th></th></tr></thead>
        <tbody id="doc-rows"></tbody>
      </table>
    </div>`;

  labelFileInputs(panel);

  const form = document.getElementById('doc-form');
  const rowsBody = document.getElementById('doc-rows');
  const notice = document.getElementById('doc-notice');
  let docs = [];

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  async function load() {
    try {
      docs = await listMyDocuments();
      rowsBody.innerHTML = docs.map((d) => `
        <tr>
          <td>${escapeHtml(d.title)}</td>
          <td>${escapeHtml(new Date(d.created_at).toLocaleDateString('ar-EG'))}</td>
          <td><span class="badge ${d.status === 'seen' ? 'active' : 'pending'}">${d.status === 'seen' ? 'تم الاطلاع' : 'مرسل'}</span></td>
          <td>${d.status === 'sent' ? `<button class="btn-small btn-delete doc-remove" type="button" data-id="${escapeHtml(d.id)}">حذف</button>` : '<span class="muted">تمت مراجعته</span>'}</td>
        </tr>`).join('') || '<tr><td colspan="4">لا توجد مستندات</td></tr>';
    } catch {
      show('تعذر تحميل المستندات');
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const file = data.get('file');
    const url = String(data.get('url') ?? '').trim();
    if (file && file.size > MAX_SIZE) return show('حجم الملف أكبر من 20 ميجا');
    if ((!file || !file.size) && !url) return show('اختر ملف أو رابط');
    try {
      await uploadMemberDocument({
        title: String(data.get('title') ?? '').trim(),
        note: String(data.get('note') ?? '').trim(),
        fileType: String(data.get('fileType') ?? '').trim(),
        file,
        url
      });
      await logAudit('upload', 'member_documents');
      form.reset();
      show('تم الإرسال', 'success');
      await load();
    } catch {
      show('حدث خطأ - حاول مرة أخرى');
    }
  });

  rowsBody.addEventListener('click', async (event) => {
    const button = event.target.closest('.doc-remove');
    if (!button) return;
    const doc = docs.find((d) => d.id === button.dataset.id);
    if (!doc || !window.confirm('حذف الملف؟')) return;
    try {
      await deleteMemberDocument(doc);
      await logAudit('delete', 'member_documents', doc.id);
      await load();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  await load();
}
