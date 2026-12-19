import { supabase, isConfigured } from './supabase-client.js';
import { getOwnProfile, listPendingMembers, setProfileStatus } from './data/profiles.js';
import { isApproved, isSuperAdmin, isHrSupervisor, isFrSupervisor, isPharmacyTeam, canApproveMembers, canManageActivities, canManagePharmacies } from './lib/permissions.js';
import { renderDashboardMenu } from './dashboard-menu.js';
import { escapeHtml } from './lib/escape.js';
import { renderActivitiesAdmin } from './activities-admin.js';
import { renderPharmacyAdmin } from './pharmacy-admin.js';
import { ROLE_LABELS, STATUS_LABELS, committeeLabel } from './lib/labels.js';
import { renderProfileCard } from './lib/render.js';
import { renderMemberFeedbackForm, renderFeedbackList } from './member-feedback.js';
import { renderHrUploadForm } from './hr-member-upload.js';
import { renderCoursesView } from './courses-view.js';
import { subscribeToTable } from './lib/realtime.js';

const notice = document.getElementById('notice');
const profileCard = document.getElementById('profile-card');
const pendingBox = document.getElementById('pending-box');

const showNotice = (message, kind = 'error') => {
  notice.hidden = false;
  notice.textContent = message;
  notice.className = `notice notice-${kind}`;
};

function renderProfile(profile) {
  profileCard.hidden = false;
  profileCard.innerHTML = renderProfileCard(profile);
}

function renderPending(profile) {
  if (profile.status === 'suspended') {
    pendingBox.innerHTML = '<div class="pending-box">حسابك موقوف. تواصل مع إدارة الفريق لو عندك استفسار.</div>';
    return;
  }
  pendingBox.innerHTML = profile.status === 'rejected'
    ? '<div class="pending-box">تم رفض طلبك. تواصل مع إدارة الفريق لو عندك استفسار.</div>'
    : '<div class="pending-box">حسابك قيد المراجعة. سيتم تفعيله بعد الموافقة.</div>';
}

// --- HR member approvals -------------------------------------------------
function renderApprovalsPanel(profile) {
  const panel = document.getElementById('approvals-panel');
  panel.hidden = false;
  panel.innerHTML = `
    <h3>طلبات الأعضاء - ${escapeHtml(profile.branch_name ?? '')}</h3>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الاسم</th><th>الهاتف</th><th>التاريخ</th><th>القرار</th></tr></thead>
        <tbody id="pending-members"></tbody>
      </table>
    </div>
    <p id="approvals-empty" class="muted" hidden>لا توجد طلبات جديدة</p>
    <div id="approvals-notice" class="notice" hidden></div>`;

  const tbody = document.getElementById('pending-members');
  const empty = document.getElementById('approvals-empty');
  const notice = document.getElementById('approvals-notice');

  async function load() {
    tbody.innerHTML = '';
    try {
      const members = await listPendingMembers(profile.branch_id);
      empty.hidden = members.length > 0;
      for (const member of members) {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${escapeHtml(member.full_name)}</td>
          <td>${escapeHtml(member.phone ?? '—')}</td>
          <td>${escapeHtml(new Date(member.created_at).toLocaleDateString('ar-EG'))}</td>
          <td>
            <button class="btn-small btn-approve" data-id="${escapeHtml(member.id)}" data-status="active">موافقة</button>
            <button class="btn-small btn-reject" data-id="${escapeHtml(member.id)}" data-status="rejected">رفض</button>
          </td>`;
        tbody.appendChild(row);
      }
    } catch {
      notice.hidden = false;
      notice.className = 'notice notice-error';
      notice.textContent = 'تعذر تحميل الطلبات';
    }
  }

  tbody.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    button.disabled = true;
    try {
      const affected = await setProfileStatus(button.dataset.id, button.dataset.status);
      if (!affected) {
        notice.hidden = false;
        notice.className = 'notice notice-error';
        notice.textContent = 'حدث خطأ - تأكد من صلاحياتك';
      }
      await load();
    } catch {
      notice.hidden = false;
      notice.className = 'notice notice-error';
      notice.textContent = 'حدث خطأ - تأكد من صلاحياتك';
    }
  });

  load();
  subscribeToTable('profiles', load);
}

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
  if (isSuperAdmin(profile)) {
    window.location.replace('admin.html'); // the Super Admin's main page
    return;
  }
  if (isHrSupervisor(profile)) {
    window.location.replace('hr.html'); // the HR supervisor's main page
    return;
  }
  if (profile.role === 'member' && profile.committee_code === 'HR') {
    window.location.replace('hr-member.html'); // the HR member's area
    return;
  }
  if (profile.role === 'member' && profile.committee_code === 'HR') {
    window.location.replace('hr-member.html'); // the HR member's organized portal
    return;
  }
  document.getElementById('panels').hidden = false;
  if (canApproveMembers(profile)) renderApprovalsPanel(profile);
  if (canApproveMembers(profile)) renderFeedbackList(document.getElementById('feedback-panel'), { title: 'الآراء والشكاوى' });
  if (profile.role === 'member') renderMemberFeedbackForm();
  if (profile.role === 'member' && profile.committee_code === 'HR') renderHrUploadForm();
  renderCoursesView();
  document.getElementById('support-panel').hidden = false;
  (await import('./support-view.js')).renderSupport('support-panel', profile);
  if (isFrSupervisor(profile)) {
    document.getElementById('discounts-panel').hidden = false;
    (await import('./discounts-admin.js')).renderDiscountsAdmin('discounts-panel', profile);
  }
  if (profile.committee_code === 'FR') {
    (await import('./contact-admin.js')).renderContactAdmin('contact-panel');
  }
  if (canManageActivities(profile)) await renderActivitiesAdmin(profile);
  if (isPharmacyTeam(profile)) await renderPharmacyAdmin(profile);
  renderDashboardMenu();
}

boot().catch(() => showNotice('حدث خطأ أثناء تحميل الصفحة'));
