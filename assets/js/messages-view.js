import { listMessageContacts, listConversation, sendMessage, markConversationRead } from './data/messages.js';
import { uploadMedia } from './data/storage.js';
import { subscribeToTable } from './lib/realtime.js';
import { escapeHtml } from './lib/escape.js';
import { labelFileInputs } from './lib/file-input.js';

// Shared Messages module (member and supervisor areas) - never a second chat system.
export async function renderMessages(containerId) {
  const panel = document.getElementById(containerId);
  panel.innerHTML = `
    <h3 class="panel-title">الرسائل</h3>
    <div class="messages-layout">
      <div class="contacts" id="msg-contacts"></div>
      <div class="conversation" id="msg-conversation"><p class="muted">اختر محادثة</p></div>
    </div>`;

  const contactsBox = document.getElementById('msg-contacts');
  const conversation = document.getElementById('msg-conversation');
  let contacts = [];
  let current = null;
  let me = null;

  const { data: { user } } = await import('./supabase-client.js').then((m) => m.supabase.auth.getUser());
  me = user?.id;

  try {
    contacts = await listMessageContacts();
  } catch {
    contactsBox.innerHTML = '<p class="muted">تعذر تحميل جهات الاتصال</p>';
    return;
  }

  contactsBox.innerHTML = contacts.length
    ? contacts.map((c) => `<button type="button" class="contact-btn" data-id="${escapeHtml(c.id)}">${escapeHtml(c.full_name)}</button>`).join('')
    : '<p class="muted">لا يوجد أشخاص متاحين</p>';

  async function openThread(contact) {
    current = contact;
    conversation.innerHTML = `
      <div class="conversation-head"><strong>${escapeHtml(contact.full_name)}</strong></div>
      <div class="message-list" id="message-list"><p class="muted">جارٍ التحميل...</p></div>
      <form id="message-form" class="admin-form">
        <label>رسالة <textarea name="body" rows="2"></textarea></label>
        <label>ملف <input name="file" type="file"></label>
        <label>صورة <input name="image" type="file" accept="image/*"></label>
        <button class="btn-primary" type="submit">إرسال</button>
      </form>
      <div id="message-notice" class="notice" hidden></div>`;
    labelFileInputs(conversation);
    await loadThread();
    await markConversationRead(contact.id).catch(() => {});

    document.getElementById('message-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(event.target);
      const file = data.get('file');
      const image = data.get('image');
      const body = String(data.get('body') ?? '').trim();
      if (!body && (!file || !file.size) && (!image || !image.size)) return;
      try {
        const attachmentUrl = file && file.size ? await uploadMedia(file, `messages/${me}/${Date.now()}-${file.name}`) : null;
        const imageUrl = image && image.size ? await uploadMedia(image, `messages/${me}/${Date.now()}-${image.name}`) : null;
        await sendMessage({ receiverId: contact.id, body, attachmentUrl, imageUrl });
        event.target.reset();
        await loadThread();
      } catch {
        const notice = document.getElementById('message-notice');
        notice.hidden = false;
        notice.className = 'notice notice-error';
        notice.textContent = 'تعذر الإرسال';
      }
    });
  }

  async function loadThread() {
    if (!current) return;
    const list = document.getElementById('message-list');
    try {
      const rows = await listConversation(current.id);
      list.innerHTML = rows.map((m) => `
        <div class="message ${m.sender_id === me ? 'mine' : 'theirs'}">
          ${m.body ? `<p>${escapeHtml(m.body)}</p>` : ''}
          ${m.image_url ? `<img class="message-image" src="${escapeHtml(m.image_url)}" alt="صورة" loading="lazy">` : ''}
          ${m.attachment_url ? `<a href="${escapeHtml(m.attachment_url)}" target="_blank" rel="noopener">مرفق</a>` : ''}
          <span class="muted">${escapeHtml(new Date(m.created_at).toLocaleTimeString('ar-EG'))}${m.sender_id === me ? (m.read_at ? ' · تم القراءة' : ' · مرسلة') : ''}</span>
        </div>`).join('') || '<p class="muted">لا توجد رسائل بعد</p>';
      list.scrollTop = list.scrollHeight;
    } catch {
      list.innerHTML = '<p class="muted">تعذر تحميل المحادثة</p>';
    }
  }

  contactsBox.addEventListener('click', (event) => {
    const button = event.target.closest('.contact-btn');
    if (!button) return;
    for (const b of contactsBox.querySelectorAll('.contact-btn')) b.classList.toggle('active', b === button);
    const contact = contacts.find((c) => c.id === button.dataset.id);
    if (contact) openThread(contact);
  });

  subscribeToTable('messages', () => loadThread());
}
