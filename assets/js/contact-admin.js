import {
  getContactSettings, updateContactSettings, getDonationSettings, updateDonationSettings,
  listContactMessages, markContactMessageRead, deleteContactMessage
} from './data/contact.js';
import { escapeHtml } from './lib/escape.js';

// Shared by the Super Admin, HR supervisors and FR supervisors.
export async function renderContactAdmin(containerId) {
  const panel = document.getElementById(containerId);
  panel.innerHTML = `
    <h3 class="panel-title">التواصل والتبرعات</h3>
    <div id="contact-admin-notice" class="notice" hidden></div>

    <form id="contact-settings-form" class="admin-form">
      <h4>بيانات التواصل</h4>
      <label>رابط واتساب <input name="whatsappUrl" type="url" placeholder="https://wa.me/..."></label>
      <label>البريد الإلكتروني <input name="email" type="email"></label>
      <label>المواقع والمقرات <input name="location"></label>
      <button class="btn-primary" type="submit">حفظ بيانات التواصل</button>
    </form>

    <form id="donation-settings-form" class="admin-form">
      <h4>بيانات التبرع</h4>
      <label>اسم الحساب <input name="bankName"></label>
      <label>فودافون كاش <input name="vodafoneCash"></label>
      <label>إنستاباي <input name="instapay"></label>
      <label>خط التواصل <input name="hotline"></label>
      <label>ملاحظة <textarea name="note" rows="2"></textarea></label>
      <button class="btn-primary" type="submit">حفظ بيانات التبرع</button>
    </form>

    <h4 class="panel-title">رسائل التواصل الواردة</h4>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الاسم</th><th>وسيلة التواصل</th><th>الموضوع</th><th>الرسالة</th><th>التاريخ</th><th>الحالة</th><th></th></tr></thead>
        <tbody id="contact-msg-rows"></tbody>
      </table>
    </div>
    <p id="contact-msg-empty" class="muted" hidden>لا توجد رسائل</p>`;

  const contactForm = document.getElementById('contact-settings-form');
  const donationForm = document.getElementById('donation-settings-form');
  const rows = document.getElementById('contact-msg-rows');
  const empty = document.getElementById('contact-msg-empty');
  const notice = document.getElementById('contact-admin-notice');

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  async function loadSettings() {
    const [contact, donation] = await Promise.all([getContactSettings(), getDonationSettings()]);
    if (contact) {
      contactForm.whatsappUrl.value = contact.whatsapp_url ?? '';
      contactForm.email.value = contact.email ?? '';
      contactForm.location.value = contact.location ?? '';
    }
    if (donation) {
      donationForm.bankName.value = donation.bank_name ?? '';
      donationForm.vodafoneCash.value = donation.vodafone_cash ?? '';
      donationForm.instapay.value = donation.instapay ?? '';
      donationForm.hotline.value = donation.hotline ?? '';
      donationForm.note.value = donation.note ?? '';
    }
  }

  async function loadMessages() {
    rows.innerHTML = '';
    try {
      const messages = await listContactMessages();
      empty.hidden = messages.length > 0;
      for (const m of messages) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${escapeHtml(m.name)}</td>
          <td>${escapeHtml(m.contact)}</td>
          <td>${escapeHtml(m.subject ?? '—')}</td>
          <td class="message-cell">${escapeHtml(m.message)}</td>
          <td>${escapeHtml(new Date(m.created_at).toLocaleDateString('ar-EG'))}</td>
          <td><span class="badge ${m.status === 'read' ? 'active' : 'pending'}">${m.status === 'read' ? 'مقروءة' : 'جديدة'}</span></td>
          <td>
            ${m.status === 'new' ? `<button class="btn-small btn-approve msg-read" type="button" data-id="${escapeHtml(m.id)}">مقروءة</button>` : ''}
            <button class="btn-small btn-delete msg-delete" type="button" data-id="${escapeHtml(m.id)}">حذف</button>
          </td>`;
        rows.appendChild(tr);
      }
    } catch {
      show('تعذر تحميل الرسائل');
    }
  }

  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(contactForm);
    try {
      await updateContactSettings({
        whatsappUrl: String(data.get('whatsappUrl') ?? '').trim(),
        email: String(data.get('email') ?? '').trim(),
        location: String(data.get('location') ?? '').trim()
      });
      show('تم حفظ بيانات التواصل', 'success');
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  donationForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(donationForm);
    try {
      await updateDonationSettings({
        bankName: String(data.get('bankName') ?? '').trim(),
        vodafoneCash: String(data.get('vodafoneCash') ?? '').trim(),
        instapay: String(data.get('instapay') ?? '').trim(),
        hotline: String(data.get('hotline') ?? '').trim(),
        note: String(data.get('note') ?? '').trim()
      });
      show('تم حفظ بيانات التبرع', 'success');
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  rows.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    button.disabled = true;
    try {
      if (button.classList.contains('msg-read')) await markContactMessageRead(button.dataset.id);
      else if (button.classList.contains('msg-delete')) {
        if (!window.confirm('حذف الرسالة؟')) { button.disabled = false; return; }
        await deleteContactMessage(button.dataset.id);
      }
      await loadMessages();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
      button.disabled = false;
    }
  });

  try {
    await loadSettings();
    await loadMessages();
  } catch {
    show('تعذر تحميل بيانات التواصل');
  }
}
