import { listAllProfilesWithTitles, setMembershipStatus, setMemberTitles, listPendingSupervisors, setProfileStatus } from '../data/profiles.js';
import { listTitles } from '../data/titles.js';
import { escapeHtml } from '../lib/escape.js';
import { membershipLabel, STATUS_LABELS, committeeLabel } from '../lib/labels.js';
import { filterMembers } from '../lib/filters.js';

const MEMBERSHIP_VALUES = ['active', 'volunteer', 'suspended', 'alumni'];

export async function renderMembers() {
  const panel = document.getElementById('tab-members');
  panel.innerHTML = `
    <h3 class="panel-title">طلبات المشرفين</h3>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الاسم</th><th>الفرع</th><th>اللجنة</th><th>القرار</th></tr></thead>
        <tbody id="admin-pending-supervisors"></tbody>
      </table>
    </div>
    <p id="supervisors-admin-empty" class="muted" hidden>لا توجد طلبات مشرفين</p>

    <h3 class="panel-title">الأعضاء</h3>
    <div class="filter-bar">
      <label>بحث بالاسم <input id="member-search" type="search" placeholder="اكتب اسم..."></label>
      <label>الفرع <select id="filter-branch"><option value="">كل الفروع</option></select></label>
      <label>اللجنة <select id="filter-committee"><option value="">كل اللجان</option></select></label>
      <label>الدور
        <select id="filter-role">
          <option value="">كل الأدوار</option>
          <option value="super_admin">Super Admin</option>
          <option value="supervisor">مشرف</option>
          <option value="member">عضو</option>
        </select>
      </label>
      <label>الحالة
        <select id="filter-status">
          <option value="">كل الحالات</option>
          <option value="pending">قيد المراجعة</option>
          <option value="active">نشط</option>
          <option value="rejected">مرفوض</option>
        </select>
      </label>
    </div>
    <p id="members-count" class="muted"></p>
    <div id="members-notice" class="notice" hidden></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الاسم</th><th>الفرع</th><th>اللجنة</th><th>العضوية</th><th>المسميات</th><th>الحالة</th></tr></thead>
        <tbody id="member-rows"></tbody>
      </table>
    </div>`;

  const rowsBody = document.getElementById('member-rows');
  const notice = document.getElementById('members-notice');
  const search = document.getElementById('member-search');
  let titles = [];
  let members = [];

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  const filterBranch = document.getElementById('filter-branch');
  const filterCommittee = document.getElementById('filter-committee');
  const filterRole = document.getElementById('filter-role');
  const filterStatus = document.getElementById('filter-status');
  const membersCount = document.getElementById('members-count');

  const currentFilters = () => ({
    needle: search.value,
    branchName: filterBranch.value,
    committeeCode: filterCommittee.value,
    role: filterRole.value,
    status: filterStatus.value
  });

  function fillFilters() {
    const branches = [...new Set(members.map((m) => m.branches?.name).filter(Boolean))];
    const committees = [...new Set(members.map((m) => m.committees?.code).filter(Boolean))];
    filterBranch.innerHTML = '<option value="">كل الفروع</option>'
      + branches.map((b) => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
    filterCommittee.innerHTML = '<option value="">كل اللجان</option>'
      + committees.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(committeeLabel(c))}</option>`).join('');
  }

  function renderRows() {
    const filtered = filterMembers(members, currentFilters());
    membersCount.textContent = `${filtered.length} من ${members.length} حساب`;
    rowsBody.innerHTML = '';
    for (const member of filtered) {
      const myTitleIds = new Set((member.member_titles ?? []).map((t) => t.title_id));
      const options = titles
        .map((t) => `<option value="${escapeHtml(t.id)}" ${myTitleIds.has(t.id) ? 'selected' : ''}>${escapeHtml(t.name)}</option>`)
        .join('');
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(member.full_name)}</td>
        <td>${escapeHtml(member.branches?.name ?? '—')}</td>
        <td>${escapeHtml(member.committees?.code ? committeeLabel(member.committees.code) : '—')}</td>
        <td>
          <select class="membership-select" data-id="${escapeHtml(member.id)}" aria-label="العضوية">
            ${MEMBERSHIP_VALUES.map((s) => `<option value="${s}" ${member.membership_status === s ? 'selected' : ''}>${membershipLabel(s)}</option>`).join('')}
          </select>
        </td>
        <td class="titles-cell">
          <select multiple class="titles-select" data-id="${escapeHtml(member.id)}" aria-label="المسميات">${options}</select>
          <button type="button" class="btn-small btn-approve titles-save" data-id="${escapeHtml(member.id)}">حفظ</button>
        </td>
        <td><span class="badge ${escapeHtml(member.status)}">${escapeHtml(STATUS_LABELS[member.status] ?? member.status)}</span></td>`;
      rowsBody.appendChild(tr);
    }
  }

  async function load() {
    try {
      [titles, members] = await Promise.all([listTitles(), listAllProfilesWithTitles()]);
      fillFilters();
      renderRows();
    } catch {
      show('تعذر تحميل الأعضاء');
    }
  }

  const supervisorsBody = document.getElementById('admin-pending-supervisors');
  const supervisorsEmpty = document.getElementById('supervisors-admin-empty');

  async function loadSupervisors() {
    supervisorsBody.innerHTML = '';
    try {
      const supervisors = await listPendingSupervisors();
      supervisorsEmpty.hidden = supervisors.length > 0;
      for (const s of supervisors) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${escapeHtml(s.full_name)}</td>
          <td>${escapeHtml(s.branches?.name ?? '—')}</td>
          <td>${escapeHtml(s.committees?.code ? committeeLabel(s.committees.code) : '—')}</td>
          <td>
            <button class="btn-small btn-approve" data-id="${escapeHtml(s.id)}" data-status="active">موافقة</button>
            <button class="btn-small btn-reject" data-id="${escapeHtml(s.id)}" data-status="rejected">رفض</button>
          </td>`;
        supervisorsBody.appendChild(tr);
      }
    } catch {
      show('تعذر تحميل طلبات المشرفين');
    }
  }

  supervisorsBody.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    button.disabled = true;
    try {
      await setProfileStatus(button.dataset.id, button.dataset.status);
      await loadSupervisors();
      await load();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  for (const el of [search, filterBranch, filterCommittee, filterRole, filterStatus]) {
    el.addEventListener('input', renderRows);
    el.addEventListener('change', renderRows);
  }

  rowsBody.addEventListener('change', async (event) => {
    if (!event.target.matches('.membership-select')) return;
    const select = event.target;
    try {
      await setMembershipStatus(select.dataset.id, select.value);
      const member = members.find((m) => m.id === select.dataset.id);
      if (member) member.membership_status = select.value;
      show('تم تحديث العضوية', 'success');
      document.dispatchEvent(new CustomEvent('admin-data-changed', { detail: 'overview' }));
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
      await load();
    }
  });

  rowsBody.addEventListener('click', async (event) => {
    const button = event.target.closest('.titles-save');
    if (!button) return;
    const select = rowsBody.querySelector(`.titles-select[data-id="${button.dataset.id}"]`);
    const ids = [...select.selectedOptions].map((o) => o.value);
    try {
      await setMemberTitles(button.dataset.id, ids);
      const member = members.find((m) => m.id === button.dataset.id);
      if (member) member.member_titles = ids.map((id) => ({ title_id: id }));
      show('تم حفظ المسميات', 'success');
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  await loadSupervisors();
  await load();
}
