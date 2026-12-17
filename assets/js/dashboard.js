import { supabase, isConfigured } from './supabase-client.js';
import {
  getOwnProfile, listPendingMembers, setProfileStatus,
  listPendingSupervisors, listAllProfiles
} from './data/profiles.js';
import { isApproved, canApproveMembers, canApproveSupervisors, canManageActivities, canManageBoard, canManagePharmacies } from './lib/permissions.js';
import { escapeHtml } from './lib/escape.js';
import { renderActivitiesAdmin } from './activities-admin.js';
import { renderBoardAdmin } from './board-admin.js';
import { renderPharmaciesAdmin } from './pharmacies-admin.js';
import { ROLE_LABELS, STATUS_LABELS, committeeLabel } from './lib/labels.js';
import { renderProfileCard } from './lib/render.js';
import { renderMemberFeedbackForm, renderFeedbackList } from './member-feedback.js';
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

// --- Super Admin: supervisor approvals + all users -----------------------
function renderSuperAdminPanel() {
  const panel = document.getElementById('approvals-panel');
  panel.hidden = false;
  panel.innerHTML = `
    <h3>طلبات المشرفين</h3>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الاسم</th><th>الفرع</th><th>اللجنة</th><th>القرار</th></tr></thead>
        <tbody id="pending-supervisors"></tbody>
      </table>
    </div>
    <p id="supervisors-empty" class="muted" hidden>لا توجد طلبات مشرفين</p>
    <div id="admin-notice" class="notice" hidden></div>
    <h3 class="panel-subtitle">كل المستخدمين</h3>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الاسم</th><th>الدور</th><th>الفرع</th><th>اللجنة</th><th>الحالة</th></tr></thead>
        <tbody id="all-users"></tbody>
      </table>
    </div>`;

  const supervisorsBody = document.getElementById('pending-supervisors');
  const supervisorsEmpty = document.getElementById('supervisors-empty');
  const usersBody = document.getElementById('all-users');
  const notice = document.getElementById('admin-notice');

  const showError = () => {
    notice.hidden = false;
    notice.className = 'notice notice-error';
    notice.textContent = 'حدث خطأ - تأكد من صلاحياتك';
  };

  async function load() {
    supervisorsBody.innerHTML = '';
    usersBody.innerHTML = '';
    try {
      const [supervisors, users] = await Promise.all([listPendingSupervisors(), listAllProfiles()]);
      supervisorsEmpty.hidden = supervisors.length > 0;
      for (const s of supervisors) {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${escapeHtml(s.full_name)}</td>
          <td>${escapeHtml(s.branches?.name ?? '—')}</td>
          <td>${escapeHtml(s.committees?.code ? committeeLabel(s.committees.code) : '—')}</td>
          <td>
            <button class="btn-small btn-approve" data-id="${escapeHtml(s.id)}" data-status="active">موافقة</button>
            <button class="btn-small btn-reject" data-id="${escapeHtml(s.id)}" data-status="rejected">رفض</button>
          </td>`;
        supervisorsBody.appendChild(row);
      }
      for (const u of users) {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${escapeHtml(u.full_name)}</td>
          <td>${escapeHtml(ROLE_LABELS[u.role] ?? u.role)}</td>
          <td>${escapeHtml(u.branches?.name ?? '—')}</td>
          <td>${escapeHtml(u.committees?.code ? committeeLabel(u.committees.code) : '—')}</td>
          <td><span class="badge ${escapeHtml(u.status)}">${escapeHtml(STATUS_LABELS[u.status] ?? u.status)}</span></td>`;
        usersBody.appendChild(row);
      }
    } catch {
      showError();
    }
  }

  supervisorsBody.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    button.disabled = true;
    try {
      const affected = await setProfileStatus(button.dataset.id, button.dataset.status);
      if (!affected) showError();
      await load();
    } catch {
      showError();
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
  document.getElementById('panels').hidden = false;
  if (canApproveSupervisors(profile)) {
    document.getElementById('logout-btn')?.insertAdjacentHTML('beforebegin', '<a href="admin.html">الإدارة</a>');
    document.getElementById('pending-box').insertAdjacentHTML('afterend', `
      <a class="panel shortcut-card" href="admin.html">
        <strong>الإدارة العليا</strong>
        <span class="muted">الأعضاء، المشاريع، الآراء والشكاوى، المسميات، مجلس الإدارة السنوي</span>
      </a>`);
  }
  if (canApproveMembers(profile)) renderApprovalsPanel(profile);
  if (canApproveMembers(profile)) renderFeedbackList(document.getElementById('feedback-panel'), { title: 'الآراء والشكاوى' });
  if (profile.role === 'member') renderMemberFeedbackForm();
  if (canApproveSupervisors(profile)) renderSuperAdminPanel();
  if (canManageActivities(profile)) await renderActivitiesAdmin(profile);
  if (canManageBoard(profile)) await renderBoardAdmin();
  if (canManagePharmacies(profile)) await renderPharmaciesAdmin(profile);
}

boot().catch(() => showNotice('حدث خطأ أثناء تحميل الصفحة'));
