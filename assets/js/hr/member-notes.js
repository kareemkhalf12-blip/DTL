import { listMemberNotes, addNoteReply } from '../data/member-notes.js';
import { escapeHtml } from '../lib/escape.js';

export async function renderMemberNotes(containerId = 'tab-member-notes') {
  const panel = document.getElementById(containerId);
  panel.innerHTML = `
    <h3 class="panel-title">ملاحظات وآراء الأعضاء</h3>
    <div id="notes-notice" class="notice" hidden></div>
    <div id="note-admin-list"><p class="muted">جارٍ التحميل...</p></div>`;

  const list = document.getElementById('note-admin-list');
  const notice = document.getElementById('notes-notice');

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  async function load() {
    try {
      const notes = await listMemberNotes();
      list.innerHTML = notes.map((n) => `
        <div class="feedback-item">
          <div class="feedback-head">
            <strong>${escapeHtml(n.profiles?.full_name ?? '')} - ${escapeHtml(n.subject)}</strong>
            <span class="badge ${n.status === 'replied' ? 'active' : 'pending'}">${n.status === 'replied' ? 'تم الرد' : 'مرسلة'}</span>
          </div>
          <p>${escapeHtml(n.body)}</p>
          ${(n.note_replies ?? []).map((r) => `<div class="reply-line"><i class="fa-solid fa-reply"></i> ${escapeHtml(r.body)}</div>`).join('')}
          <form class="reply-form admin-form" data-note="${escapeHtml(n.id)}">
            <label>رد <input name="reply" placeholder="اكتب الرد..."></label>
            <button class="btn-small btn-approve" type="submit">إرسال الرد</button>
          </form>
        </div>`).join('') || '<p class="muted">لا توجد ملاحظات</p>';
    } catch {
      show('تعذر تحميل الملاحظات');
    }
  }

  list.addEventListener('submit', async (event) => {
    const form = event.target.closest('.reply-form');
    if (!form) return;
    event.preventDefault();
    const body = String(new FormData(form).get('reply') ?? '').trim();
    if (!body) return;
    try {
      await addNoteReply(form.dataset.note, body);
      await load();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  await load();
}
