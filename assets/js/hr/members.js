import { listBranchMembers, setProfileStatus, deleteProfile, listPendingMembers } from '../data/profiles.js';
import { listSheet, addSheetEntry, deleteSheetEntry } from '../data/activity-sheet.js';
import { escapeHtml } from '../lib/escape.js';
import { ROLE_LABELS, STATUS_LABELS, membershipLabel, committeeLabel } from '../lib/labels.js';
import { filterMembers } from '../lib/filters.js';

export async function renderHrMembers(profile) {
  const panel = document.getElementById('tab-members');
  panel.innerHTML = `
    <h3 class="panel-title">طلبات انتظار الموافقة</h3>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الاسم</th><th>الهاتف</th><th>التاريخ</th><th>القرار</th></tr></thead>
        <tbody id="hr-pending-rows"></tbody>
      </table>
    </div>
    <p id="hr-pending-empty" class="muted" hidden>لا توجد طلبات جديدة</p>

    <h3 class="panel-title">الأعضاء - ${escapeHtml(profile.branch_name ?? '')}</h3>
    <div class="filter-bar">
      <label>بحث بالاسم <input id="hr-member-search" type="search" placeholder="اكتب اسم..."></label>
    </div>
    <div id="hr-members-notice" class="notice" hidden></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الاسم</th><th>اللجنة</th><th>الحالة</th><th>العضوية</th><th>القرار</th></tr></thead>
        <tbody id="hr-member-rows"></tbody>
      </table>
    </div>
    <div id="sheet-box" class="panel" hidden></div>`;

  const rows = document.getElementById('hr-member-rows');
  const search = document.getElementById('hr-member-search');
  const notice = document.getElementById('hr-members-notice');
  const sheetBox = document.getElementById('sheet-box');
  let members = [];

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  function renderRows() {
    rows.innerHTML = '';
    for (const m of filterMembers(members, { needle: search.value })) {
      const frozen = m.status === 'suspended';
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(m.full_name)}</td>
        <td>${escapeHtml(m.committees?.code ? committeeLabel(m.committees.code) : '—')}</td>
        <td><span class="badge ${escapeHtml(m.status)}">${escapeHtml(STATUS_LABELS[m.status] ?? m.status)}</span></td>
        <td>${escapeHtml(membershipLabel(m.membership_status))}</td>
        <td>
          <button class="btn-small ${frozen ? 'btn-approve' : 'btn-edit'}" data-action="toggle" data-status="${frozen ? 'active' : 'suspended'}">${frozen ? 'تفعيل' : 'تجميد'}</button>
          <button class="btn-small btn-approve" data-action="sheet">شيت الأنشطة</button>
          <button class="btn-small btn-delete" data-action="delete">حذف</button>
        </td>`;
      tr.dataset.member = JSON.stringify(m);
      rows.appendChild(tr);
    }
  }

  async function load() {
    try {
      members = await listBranchMembers(profile.branch_id);
      renderRows();
    } catch {
      show('تعذر تحميل الأعضاء');
    }
  }

  const pendingBody = document.getElementById('hr-pending-rows');
  const pendingEmpty = document.getElementById('hr-pending-empty');

  async function loadPending() {
    pendingBody.innerHTML = '';
    try {
      const pending = await listPendingMembers(profile.branch_id);
      pendingEmpty.hidden = pending.length > 0;
      for (const p of pending) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${escapeHtml(p.full_name)}</td>
          <td>${escapeHtml(p.phone ?? '—')}</td>
          <td>${escapeHtml(new Date(p.created_at).toLocaleDateString('ar-EG'))}</td>
          <td>
            <button class="btn-small btn-approve pending-act" type="button" data-id="${escapeHtml(p.id)}" data-status="active">موافقة</button>
            <button class="btn-small btn-reject pending-act" type="button" data-id="${escapeHtml(p.id)}" data-status="rejected">رفض</button>
          </td>`;
        pendingBody.appendChild(tr);
      }
    } catch {
      show('تعذر تحميل الطلبات');
    }
  }

  pendingBody.addEventListener('click', async (event) => {
    const button = event.target.closest('.pending-act');
    if (!button) return;
    button.disabled = true;
    try {
      const affected = await setProfileStatus(button.dataset.id, button.dataset.status);
      if (!affected) throw new Error('no rows');
      show(button.dataset.status === 'active' ? 'تمت الموافقة على العضو' : 'تم رفض الطلب', 'success');
      await loadPending();
      await load();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
      button.disabled = false;
    }
  });

  async function openSheet(member) {
    sheetBox.hidden = false;
    sheetBox.innerHTML = `
      <h4>شيت أنشطة: ${escapeHtml(member.full_name)}</h4>
      <form id="sheet-form" class="admin-form">
        <label>النشاط <input name="title" required></label>
        <label>ملاحظات <textarea name="notes" rows="2"></textarea></label>
        <label>التاريخ <input name="activityDate" type="date"></label>
        <button class="btn-small btn-approve" type="submit">إضافة</button>
      </form>
      <div id="sheet-notice" class="notice" hidden></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>النشاط</th><th>ملاحظات</th><th>التاريخ</th><th></th></tr></thead>
          <tbody id="sheet-rows"></tbody>
        </table>
      </div>
      <p id="sheet-empty" class="muted" hidden>لا توجد ملاحظات</p>`;

    const sheetNotice = document.getElementById('sheet-notice');
    const showSheet = (message, kind = 'error') => {
      sheetNotice.hidden = false;
      sheetNotice.className = `notice notice-${kind}`;
      sheetNotice.textContent = message;
    };

    async function loadSheet() {
      try {
        const entries = await listSheet(member.id);
        document.getElementById('sheet-empty').hidden = entries.length > 0;
        document.getElementById('sheet-rows').innerHTML = entries.map((e) => `
          <tr>
            <td>${escapeHtml(e.title)}</td>
            <td>${escapeHtml(e.notes ?? '—')}</td>
            <td>${escapeHtml(e.activity_date)}</td>
            <td><button class="btn-small btn-delete sheet-remove" type="button" data-id="${escapeHtml(e.id)}">حذف</button></td>
          </tr>`).join('');
      } catch {
        showSheet('تعذر تحميل الشيت');
      }
    }

    document.getElementById('sheet-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(event.target);
      try {
        await addSheetEntry(member.id, {
          title: String(data.get('title') ?? '').trim(),
          notes: String(data.get('notes') ?? '').trim(),
          activityDate: String(data.get('activityDate') ?? '')
        });
        event.target.reset();
        await loadSheet();
      } catch {
        showSheet('حدث خطأ - تأكد من صلاحياتك');
      }
    });

    document.getElementById('sheet-rows').addEventListener('click', async (event) => {
      const button = event.target.closest('.sheet-remove');
      if (!button) return;
      try {
        await deleteSheetEntry(button.dataset.id);
        await loadSheet();
      } catch {
        showSheet('حدث خطأ');
      }
    });

    sheetBox.scrollIntoView({ behavior: 'smooth' });
    await loadSheet();
  }

  rows.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const member = JSON.parse(button.closest('tr').dataset.member);
    button.disabled = true;
    try {
      if (button.dataset.action === 'toggle') {
        const affected = await setProfileStatus(member.id, button.dataset.status);
        if (!affected) throw new Error('no rows updated');
        show(button.dataset.status === 'suspended' ? 'تم تجميد العضو' : 'تم تفعيل العضو', 'success');
        await load();
      } else if (button.dataset.action === 'delete') {
        if (!window.confirm(`حذف ${member.full_name} نهائيًا؟`)) {
          button.disabled = false;
          return;
        }
        await deleteProfile(member.id);
        show('تم حذف العضو', 'success');
        await load();
      } else if (button.dataset.action === 'sheet') {
        await openSheet(member);
        button.disabled = false;
      }
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
      button.disabled = false;
    }
  });

  search.addEventListener('input', renderRows);
  await loadPending();
  await load();
}
