import { updateOwnProfile } from '../data/profiles.js';
import { escapeHtml } from '../lib/escape.js';
import { ROLE_LABELS, STATUS_LABELS, membershipLabel, committeeLabel } from '../lib/labels.js';

export function renderMyProfile(profile) {
  const panel = document.getElementById('tab-profile');
  const rows = [
    ['الاسم', profile.full_name],
    ['البريد', profile.email ?? ''],
    ['الفرع', profile.branch_name ?? '—'],
    ['اللجنة', profile.committee_code ? committeeLabel(profile.committee_code) : '—'],
    ['الدور', ROLE_LABELS[profile.role] ?? profile.role],
    ['الحالة', STATUS_LABELS[profile.status] ?? profile.status],
    ['العضوية', membershipLabel(profile.membership_status)]
  ];
  panel.innerHTML = `
    <div class="panel">
      <h3 class="panel-title">ملفي الشخصي</h3>
      <div class="profile-card">
        ${profile.avatar_url ? `<img class="avatar" src="${escapeHtml(profile.avatar_url)}" alt="صورتي">` : ''}
        ${rows.filter(([, v]) => v).map(([k, v]) => `<div><span class="muted">${escapeHtml(k)}:</span> <strong>${escapeHtml(v)}</strong></div>`).join('')}
      </div>
      <h4 class="panel-title">تعديل بياناتي الأساسية</h4>
      <form id="profile-form" class="admin-form">
        <label>رقم الهاتف <input name="phone" value="${escapeHtml(profile.phone ?? '')}"></label>
        <label>رابط الصورة الشخصية <input name="avatarUrl" type="url" value="${escapeHtml(profile.avatar_url ?? '')}"></label>
        <button class="btn-primary" type="submit">حفظ</button>
      </form>
      <div id="profile-notice" class="notice" hidden></div>
      <p class="muted">الدور والحالة واللجنة والقوافل بيتم ضبطها من مشرف HR.</p>
    </div>`;

  const form = document.getElementById('profile-form');
  const notice = document.getElementById('profile-notice');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    try {
      await updateOwnProfile({
        phone: String(data.get('phone') ?? '').trim(),
        avatarUrl: String(data.get('avatarUrl') ?? '').trim()
      });
      notice.hidden = false;
      notice.className = 'notice notice-success';
      notice.textContent = 'تم الحفظ';
    } catch {
      notice.hidden = false;
      notice.className = 'notice notice-error';
      notice.textContent = 'حدث خطأ - حاول مرة أخرى';
    }
  });
}
