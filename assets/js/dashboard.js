import { supabase, isConfigured } from './supabase-client.js';
import { getOwnProfile, signOut } from './data/profiles.js';
import { isApproved } from './lib/permissions.js';

const notice = document.getElementById('notice');
const profileCard = document.getElementById('profile-card');
const pendingBox = document.getElementById('pending-box');

const ROLE_LABELS = { super_admin: 'Super Admin', supervisor: 'مشرف', member: 'عضو' };
const STATUS_LABELS = { pending: 'قيد المراجعة', active: 'نشط', rejected: 'مرفوض' };

const showNotice = (message, kind = 'error') => {
  notice.hidden = false;
  notice.textContent = message;
  notice.className = `notice notice-${kind}`;
};

export const committeeLabel = (code) => (code === 'Pharmacy' ? 'فريق الصيدلة' : code);

function renderProfile(profile) {
  const rows = [
    ['الاسم', profile.full_name],
    ['الدور', ROLE_LABELS[profile.role] ?? profile.role],
    ['الفرع', profile.branch_name ?? '—'],
    ['اللجنة', profile.committee_code ? committeeLabel(profile.committee_code) : '—']
  ];
  profileCard.innerHTML = rows
    .map(([label, value]) => `<div><span class="muted">${label}:</span> <strong>${value}</strong></div>`)
    .join('') + `<span class="badge ${profile.status}">${STATUS_LABELS[profile.status] ?? profile.status}</span>`;
}

function renderPending(profile) {
  pendingBox.innerHTML = profile.status === 'rejected'
    ? '<div class="pending-box">تم رفض طلبك. تواصل مع إدارة الفريق لو عندك استفسار.</div>'
    : '<div class="pending-box">حسابك قيد المراجعة. سيتم تفعيله بعد الموافقة.</div>';
}

document.getElementById('logout-btn').addEventListener('click', async () => {
  if (isConfigured()) await signOut();
  window.location.href = 'login.html';
});

async function boot() {
  if (!isConfigured()) {
    showNotice('المنصة غير متصلة بقاعدة البيانات بعد');
    return;
  }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    window.location.replace('login.html');
    return;
  }
  const profile = await getOwnProfile();
  if (!profile) {
    showNotice('تعذر تحميل بيانات الحساب');
    return;
  }
  renderProfile(profile);
  if (!isApproved(profile)) {
    renderPending(profile);
    return; // pending/rejected users get no committee content
  }
  document.getElementById('panels').hidden = false;
}

boot().catch(() => showNotice('حدث خطأ أثناء تحميل الصفحة'));
