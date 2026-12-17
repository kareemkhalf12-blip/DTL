import { insertFeedback, listFeedback } from './data/feedback.js';
import { renderFeedbackItem } from './lib/render.js';
import { escapeHtml } from './lib/escape.js';
import { subscribeToTable } from './lib/realtime.js';

// Member side: submit an opinion/complaint (never anonymous - the author is the session user).
export function renderMemberFeedbackForm() {
  const panel = document.getElementById('feedback-panel');
  panel.hidden = false;
  panel.innerHTML = `
    <h3>رأيك أو شكوتك</h3>
    <form id="feedback-form" class="admin-form">
      <label>الرسالة <textarea name="message" rows="4" required></textarea></label>
      <button class="btn-primary" type="submit">إرسال الرأي/الشكوى</button>
    </form>
    <div id="feedback-notice" class="notice" hidden></div>`;

  const form = document.getElementById('feedback-form');
  const notice = document.getElementById('feedback-notice');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = String(new FormData(form).get('message') ?? '').trim();
    if (!message) return;
    try {
      await insertFeedback(message);
      form.reset();
      notice.hidden = false;
      notice.className = 'notice notice-success';
      notice.textContent = 'تم الإرسال';
    } catch {
      notice.hidden = false;
      notice.className = 'notice notice-error';
      notice.textContent = 'حدث خطأ - حاول مرة أخرى';
    }
  });
}

// HR supervisors (own branch) and Super Admin (all) - RLS decides what comes back.
export async function renderFeedbackList(container, { title }) {
  container.hidden = false;
  container.innerHTML = `<h3>${escapeHtml(title)}</h3><div class="feedback-items"><p class="muted">جارٍ التحميل...</p></div>`;
  const items = container.querySelector('.feedback-items');
  const load = async () => {
    try {
      const feedback = await listFeedback();
      items.innerHTML = feedback.length
        ? feedback.map(renderFeedbackItem).join('')
        : '<p class="muted">لا توجد آراء أو شكاوى</p>';
    } catch {
      items.innerHTML = '<p class="muted">تعذر تحميل الآراء والشكاوى</p>';
    }
  };
  await load();
  subscribeToTable('feedback', load);
}
