import { updateOwnProfile } from '../data/profiles.js';
import { listMyConvoyAssignments } from '../data/activity-members.js';
import { escapeHtml } from '../lib/escape.js';
import { ROLE_LABELS, STATUS_LABELS, membershipLabel, committeeLabel } from '../lib/labels.js';

function renderAvatar(profile) {
  if (profile.avatar_url) {
    return `<img src="${escapeHtml(profile.avatar_url)}" alt="${escapeHtml(profile.full_name)}">`;
  }
  const initial = (profile.full_name || 'M').trim().charAt(0).toUpperCase();
  return escapeHtml(initial);
}

export function renderMyProfile(profile) {
  const panel = document.getElementById('tab-profile');
  const roleText = ROLE_LABELS[profile.role] ?? profile.role;
  const statusText = STATUS_LABELS[profile.status] ?? profile.status;
  const committeeText = profile.committee_code ? committeeLabel(profile.committee_code) : '—';
  const membershipText = membershipLabel(profile.membership_status);

  panel.innerHTML = `
    <div class="panel profile-panel-wrap">
      <div class="profile-hero-header">
        <div class="avatar-circle">${renderAvatar(profile)}</div>
        <div class="profile-hero-info">
          <h3><i class="fa-solid fa-user-pen"></i> ${escapeHtml(profile.full_name)}</h3>
          <span class="muted">${escapeHtml(committeeText)} — ${escapeHtml(profile.branch_name ?? '—')}</span>
        </div>
        <span class="badge ${escapeHtml(profile.status)}">${escapeHtml(statusText)}</span>
      </div>

      <form id="profile-form" class="admin-form">
        <div class="profile-form-grid">
          <label><i class="fa-solid fa-user"></i> الاسم الكامل
            <input class="profile-readonly" type="text" value="${escapeHtml(profile.full_name)}" readonly>
          </label>
          <label><i class="fa-solid fa-envelope"></i> البريد الإلكتروني
            <input class="profile-readonly" type="email" value="${escapeHtml(profile.email ?? '—')}" readonly>
          </label>
          <label><i class="fa-solid fa-location-dot"></i> الفرع
            <input class="profile-readonly" type="text" value="${escapeHtml(profile.branch_name ?? '—')}" readonly>
          </label>
          <label><i class="fa-solid fa-users"></i> القسم / اللجنة
            <input class="profile-readonly" type="text" value="${escapeHtml(committeeText)}" readonly>
          </label>
          <label><i class="fa-solid fa-id-badge"></i> الدور
            <input class="profile-readonly" type="text" value="${escapeHtml(roleText)}" readonly>
          </label>
          <label><i class="fa-solid fa-shield-halved"></i> حالة العضوية
            <input class="profile-readonly" type="text" value="${escapeHtml(membershipText)}" readonly>
          </label>
          <label><i class="fa-solid fa-phone"></i> رقم الهاتف (قابل للتعديل)
            <input name="phone" type="tel" value="${escapeHtml(profile.phone ?? '')}" placeholder="010XXXXXXXX">
          </label>
          <label><i class="fa-solid fa-image"></i> رابط الصورة الشخصية (قابل للتعديل)
            <input name="avatarUrl" type="url" value="${escapeHtml(profile.avatar_url ?? '')}" placeholder="https://...">
          </label>
        </div>

        <div class="row-actions">
          <button class="btn-primary" type="submit">
            <i class="fa-solid fa-floppy-disk"></i> حفظ التعديلات
          </button>
        </div>
      </form>

      <div id="profile-notice" class="notice" hidden></div>
      <p class="muted" style="font-size:0.88rem;">
        <i class="fa-solid fa-circle-info"></i> الدور والحالة واللجنة والقوافل يتم ضبطها من مشرف HR.
      </p>

      <div class="profile-convoys-box">
        <h4><i class="fa-solid fa-truck-medical"></i> سجلي في القوافل والأنشطة</h4>
        <div id="profile-convoys-list"><p class="muted">جارٍ التحميل...</p></div>
      </div>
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
      notice.textContent = 'تم حفظ التعديلات بنجاح';
    } catch {
      notice.hidden = false;
      notice.className = 'notice notice-error';
      notice.textContent = 'حدث خطأ - حاول مرة أخرى';
    }
  });

  const convoysBox = document.getElementById('profile-convoys-list');
  listMyConvoyAssignments()
    .then((rows) => {
      if (!rows?.length) {
        convoysBox.innerHTML = '<p class="muted">لم يتم تسجيل مشاركتك في قوافل بعد.</p>';
        return;
      }
      convoysBox.innerHTML = rows.map((row) => `
        <div class="profile-convoy-row">
          <div>
            <strong>${escapeHtml(row.activities?.title ?? 'قافلة')}</strong>
            ${row.activities?.branches?.name ? `<span class="muted"> — ${escapeHtml(row.activities.branches.name)}</span>` : ''}
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            ${row.activities?.category ? `<span class="badge">${escapeHtml(row.activities.category)}</span>` : ''}
            ${row.role_title ? `<span class="badge active">${escapeHtml(row.role_title)}</span>` : ''}
          </div>
        </div>`).join('');
    })
    .catch(() => {
      convoysBox.innerHTML = '<p class="muted">تعذر تحميل سجل القوافل</p>';
    });
}
