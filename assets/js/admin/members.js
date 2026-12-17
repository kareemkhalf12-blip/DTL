import { listAllProfilesWithTitles, setMembershipStatus, setMemberTitles } from '../data/profiles.js';
import { listTitles } from '../data/titles.js';
import { escapeHtml } from '../lib/escape.js';
import { membershipLabel, STATUS_LABELS, committeeLabel } from '../lib/labels.js';

const MEMBERSHIP_VALUES = ['active', 'volunteer', 'suspended', 'alumni'];

export async function renderMembers() {
  const panel = document.getElementById('tab-members');
  panel.innerHTML = `
    <h3 class="panel-title">الأعضاء</h3>
    <label class="search-box">بحث بالاسم <input id="member-search" type="search" placeholder="اكتب اسم..."></label>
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

  function renderRows(filter = '') {
    rowsBody.innerHTML = '';
    const needle = filter.trim();
    for (const member of members.filter((m) => !needle || m.full_name.includes(needle))) {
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
      renderRows(search.value);
    } catch {
      show('تعذر تحميل الأعضاء');
    }
  }

  search.addEventListener('input', () => renderRows(search.value));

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

  await load();
}
