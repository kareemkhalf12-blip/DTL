import { listMemberNotes, createNote } from '../data/member-notes.js';
import { logAudit } from '../data/audit.js';
import { escapeHtml } from '../lib/escape.js';

export async function renderMyNotes() {
  const panel = document.getElementById('tab-notes');
  panel.innerHTML = `
    <h3 class="panel-title">ملاحظاتي وآرائي</h3>
    <form id="note-form" class="admin-form">
      <label>الموضوع <input name="subject" required></label>
      <label>الرسالة <textarea name="body" rows="4" required></textarea></label>
      <label>مرفق (اختياري) <input name="attachmentUrl" type="url" placeholder="https://..."></label>
      <button class="btn-primary" type="submit">إرسال</button>
    </form>
    <div id="note-notice" class="notice" hidden></div>
    <h4 class="panel-title">ملاحظاتي المرسلة</h4>
    <div id="note-threads"></div>`;

  const form = document.getElementById('note-form');
  const notice = document.getElementById('note-notice');
  const threads = document.getElementById('note-threads');

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  async function load() {
    try {
      const notes = await listMemberNotes();
      threads.innerHTML = notes.map((n) => `
        <div class="feedback-item">
          <div class="feedback-head">
            <strong>${escapeHtml(n.subject)}</strong>
            <span class="badge ${n.status === 'replied' ? 'active' : 'pending'}">${n.status === 'replied' ? 'تم الرد' : 'مرسلة'}</span>
          </div>
          <p>${escapeHtml(n.body)}</p>
          ${(n.note_replies ?? []).map((r) => `
            <div class="reply-line"><i class="fa-solid fa-reply"></i> ${escapeHtml(r.body)}
              <span class="muted">${escapeHtml(new Date(r.created_at).toLocaleDateString('ar-EG'))}</span>
            </div>`).join('')}
        </div>`).join('') || '<p class="muted">لم ترسل أي ملاحظة بعد</p>';
    } catch {
      show('تعذر تحميل الملاحظات');
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    try {
      await createNote({
        subject: String(data.get('subject') ?? '').trim(),
        body: String(data.get('body') ?? '').trim(),
        attachmentUrl: String(data.get('attachmentUrl') ?? '').trim()
      });
      await logAudit('create', 'member_notes');
      form.reset();
      show('تم الإرسال', 'success');
      await load();
    } catch {
      show('حدث خطأ - حاول مرة أخرى');
    }
  });

  await load();
}
