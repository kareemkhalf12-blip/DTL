import { supabase, isConfigured } from './supabase-client.js';
import { getCommitteeBySlug } from './data/branches.js';
import { escapeHtml } from './lib/escape.js';
import { ROLE_LABELS, STATUS_LABELS, committeeLabel } from './lib/labels.js';

const container = document.getElementById('committee');
const params = new URLSearchParams(window.location.search);
const branchSlug = params.get('branch');
const code = params.get('committee');

const notice = (message) => `<div class="panel">${escapeHtml(message)}</div>`;

async function boot() {
  if (!isConfigured()) {
    container.innerHTML = notice('المنصة غير متصلة بقاعدة البيانات بعد');
    return;
  }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    window.location.replace('login.html');
    return;
  }
  if (!branchSlug || !code) {
    container.innerHTML = notice('اللجنة غير موجودة');
    return;
  }

  const committee = await getCommitteeBySlug(branchSlug, code);
  if (!committee) {
    container.innerHTML = notice('اللجنة غير موجودة');
    return;
  }

  // RLS decides which rows come back: a member sees only themselves,
  // an HR supervisor their branch, Super Admin everyone.
  const { data: members, error } = await supabase
    .from('profiles')
    .select('id, full_name, role, status')
    .eq('committee_id', committee.id)
    .order('full_name');
  if (error) throw error;

  const rows = members.map((m) => `
    <tr>
      <td>${escapeHtml(m.full_name)}</td>
      <td>${escapeHtml(ROLE_LABELS[m.role] ?? m.role)}</td>
      <td><span class="badge ${escapeHtml(m.status)}">${escapeHtml(STATUS_LABELS[m.status] ?? m.status)}</span></td>
    </tr>`).join('');

  container.innerHTML = `
    <div class="panel">
      <h3>${escapeHtml(committee.branches.name)} - ${escapeHtml(committeeLabel(committee.code))}</h3>
      <p class="muted">أعضاء يمكنك رؤيتهم</p>
      ${members.length ? `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>الاسم</th><th>الدور</th><th>الحالة</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>` : '<p>لا يوجد أعضاء لعرضهم</p>'}
    </div>`;
}

boot().catch(() => {
  container.innerHTML = notice('حدث خطأ أثناء تحميل اللجنة');
});
