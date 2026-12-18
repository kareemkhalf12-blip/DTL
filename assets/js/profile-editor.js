import { updateOwnProfile } from './data/profiles.js';
import { uploadMedia } from './data/storage.js';
import { escapeHtml } from './lib/escape.js';
import { ROLE_LABELS, STATUS_LABELS, membershipLabel, committeeLabel } from './lib/labels.js';
import { labelFileInputs } from './lib/file-input.js';

// Shared profile editor: every member and supervisor can set their own photo.
export function renderProfileEditor(container, profile) {
  const rows = [
    ['الاسم', profile.full_name],
    ['الفرع', profile.branch_name ?? '—'],
    ['اللجنة', profile.committee_code ? committeeLabel(profile.committee_code) : '—'],
    ['الدور', ROLE_LABELS[profile.role] ?? profile.role],
    ['الحالة', STATUS_LABELS[profile.status] ?? profile.status],
    ['العضوية', membershipLabel(profile.membership_status)]
  ];

  container.innerHTML = `
    <div class="panel">
      <h3 class="panel-title">ملفي الشخصي</h3>
      <div class="profile-card">
        <img id="avatar-preview" class="avatar" src="${escapeHtml(profile.avatar_url ?? '')}" alt="صورتي" ${profile.avatar_url ? '' : 'hidden'}>
        ${rows.filter(([, v]) => v).map(([k, v]) => `<div><span class="muted">${escapeHtml(k)}:</span> <strong>${escapeHtml(v)}</strong></div>`).join('')}
      </div>

      <h4 class="panel-title">تعديل بياناتي الأساسية</h4>
      <form id="profile-edit-form" class="admin-form">
        <label>صورة الملف الشخصي <input name="avatarFile" type="file" accept="image/*"></label>
        <label>أو رابط الصورة <input name="avatarUrl" type="url" value="${escapeHtml(profile.avatar_url ?? '')}" placeholder="https://..."></label>
        <label>رقم الهاتف <input name="phone" value="${escapeHtml(profile.phone ?? '')}"></label>
        <button class="btn-primary" type="submit">حفظ</button>
      </form>
      <div id="profile-edit-notice" class="notice" hidden></div>
      <p class="muted">الدور والحالة واللجنة والقوافل بيتم ضبطها من مشرف HR.</p>
    </div>`;

  labelFileInputs(container);

  const form = document.getElementById('profile-edit-form');
  const notice = document.getElementById('profile-edit-notice');
  const preview = document.getElementById('avatar-preview');

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const file = data.get('avatarFile');
    try {
      let avatarUrl = String(data.get('avatarUrl') ?? '').trim();
      if (file && file.size) {
        avatarUrl = await uploadMedia(file, `avatars/${profile.id}/${Date.now()}-${file.name}`);
      }
      await updateOwnProfile({ phone: String(data.get('phone') ?? '').trim(), avatarUrl });
      profile.avatar_url = avatarUrl;
      if (avatarUrl) {
        preview.src = avatarUrl;
        preview.hidden = false;
      }
      form.avatarUrl.value = avatarUrl;
      show('تم الحفظ', 'success');
    } catch {
      show('حدث خطأ - حاول مرة أخرى');
    }
  });
}
