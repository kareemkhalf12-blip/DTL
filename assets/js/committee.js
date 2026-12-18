import { supabase, isConfigured } from './supabase-client.js';
import { getCommitteeBySlug, listCommitteesByBranch } from './data/branches.js';
import { getOwnProfile } from './data/profiles.js';
import { escapeHtml } from './lib/escape.js';
import { ROLE_LABELS, STATUS_LABELS, committeeLabel } from './lib/labels.js';
import { isSuperAdmin } from './lib/permissions.js';

const container = document.getElementById('committee');
const params = new URLSearchParams(window.location.search);
const branchSlug = params.get('branch');
const code = params.get('committee');

const notice = (message) => `<div class="panel">${escapeHtml(message)}</div>`;

function memberTable(rows, emptyText) {
  if (!rows.length) return `<p class="muted">${emptyText}</p>`;
  return `
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الاسم</th><th>الدور</th><th>الحالة</th></tr></thead>
        <tbody>
          ${rows.map((m) => `
            <tr>
              <td>${escapeHtml(m.full_name)}</td>
              <td>${escapeHtml(ROLE_LABELS[m.role] ?? m.role)}</td>
              <td><span class="badge ${escapeHtml(m.status)}">${escapeHtml(STATUS_LABELS[m.status] ?? m.status)}</span></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

async function boot() {
  if (!isConfigured()) {
    container.innerHTML = notice('المنصة غير متصلة بقاعدة البيانات بعد');
    return;
  }
  if (!branchSlug || !code) {
    container.innerHTML = notice('اللجنة غير موجودة');
    return;
  }

  const returnUrl = `committee.html?branch=${encodeURIComponent(branchSlug)}&committee=${encodeURIComponent(code)}`;
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    // come back to this committee after logging in
    sessionStorage.setItem('DTL_RETURN', returnUrl);
    container.innerHTML = `
      <div class="panel admin-auth-box">
        <h3 class="auth-title">${escapeHtml(committeeLabel(code))} - ${escapeHtml(branchSlug)}</h3>
        <p class="muted">سجّل الدخول لعرض مشرفي وأعضاء اللجنة.</p>
        <div class="team-cta">
          <a class="btn-primary" href="login.html">تسجيل الدخول</a>
          <a class="btn-primary" href="register.html">إنشاء حساب</a>
        </div>
      </div>`;
    return;
  }

  const committee = await getCommitteeBySlug(branchSlug, code);
  if (!committee) {
    container.innerHTML = notice('اللجنة غير موجودة');
    return;
  }

  const [ownProfile, committees] = await Promise.all([
    getOwnProfile(),
    listCommitteesByBranch(committee.branch_id)
  ]);
  const others = committees.filter((c) => c.id !== committee.id);
  const quickLinks = `
    <div class="quick-links">
      <a href="home-page.html">الرئيسية</a>
      <a href="team-committees.html">لجان الفريق</a>
      <a href="dashboard.html">لوحة التحكم</a>
      ${isSuperAdmin(ownProfile) ? '<a href="admin.html">الإدارة</a>' : ''}
      ${others.map((c) => `<a class="quick-chip" href="committee.html?branch=${encodeURIComponent(committee.branches.slug)}&amp;committee=${encodeURIComponent(c.code)}">${escapeHtml(committeeLabel(c.code))}</a>`).join('')}
    </div>`;

  // The directory function returns the committee's active supervisors and
  // members (name + role only) for any signed-in user; `profiles` itself stays
  // private under RLS.
  const { data: members, error } = await supabase.rpc('committee_directory', {
    p_branch_slug: branchSlug,
    p_committee_code: code
  });
  if (error) throw error;

  const supervisors = members.filter((m) => m.role === 'supervisor');
  const regularMembers = members.filter((m) => m.role !== 'supervisor');

  container.innerHTML = `
    ${quickLinks}
    <div class="panel">
      <h3><i class="fa-solid fa-sitemap"></i> ${escapeHtml(committee.branches.name)} — ${escapeHtml(committeeLabel(committee.code))}</h3>
      <div class="kpi-grid">
        <div class="kpi"><span class="kpi-value">${escapeHtml(supervisors.length)}</span><span class="kpi-label">المشرفون</span></div>
        <div class="kpi"><span class="kpi-value">${escapeHtml(regularMembers.length)}</span><span class="kpi-label">الأعضاء</span></div>
      </div>

      <h4 class="panel-title"><i class="fa-solid fa-user-shield"></i> المشرفون</h4>
      ${memberTable(supervisors, 'لا يوجد مشرفون لعرضهم')}

      <h4 class="panel-title"><i class="fa-solid fa-users"></i> الأعضاء</h4>
      ${memberTable(regularMembers, 'لا يوجد أعضاء لعرضهم')}
    </div>`;
}

boot().catch(() => {
  container.innerHTML = notice('حدث خطأ أثناء تحميل اللجنة');
});
