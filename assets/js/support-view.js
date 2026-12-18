import { supabase } from './supabase-client.js';
import {
  listSupportRequests, listSupportResponses, createSupportRequest, updateSupportRequest,
  setSupportStatus, respondToRequest, listPendingMembers,
  listSupportNotifications, markNotificationsRead
} from './data/support.js';
import { escapeHtml } from './lib/escape.js';
import { committeeLabel } from './lib/labels.js';
import { isSuperAdmin, isHrSupervisor } from './lib/permissions.js';

const PRIORITY = { normal: 'عادي', urgent: 'عاجل' };
const STATUS = { open: 'مفتوح', fulfilled: 'تم التوفير', closed: 'مغلق', cancelled: 'ملغي' };
const DECISION = { approved: 'موافق', rejected: 'رافض' };

// One shared list for every area: members respond, committee supervisors open
// and manage requests, HR / Super Admin see and manage everything.
export async function renderSupport(containerId, profile) {
  const panel = document.getElementById(containerId);
  if (!panel) return;
  const manageAll = isSuperAdmin(profile) || isHrSupervisor(profile);
  const canCreate = manageAll || profile.role === 'supervisor';
  const canRespond = profile.role === 'member';
  const me = profile.id;

  panel.innerHTML = `
    <h3 class="panel-title">الدعم</h3>
    <div id="support-notifications"></div>
    ${canCreate ? `
    <form id="support-form" class="admin-form">
      <input type="hidden" name="editingId">
      <h4 id="support-form-title">طلب دعم جديد</h4>
      <label>اللجنة <select name="committeeId" id="support-committee"></select></label>
      <label>عنوان الطلب <input name="title" required maxlength="120"></label>
      <label>تفاصيل الطلب
        <textarea name="details" rows="3" required placeholder="اكتب المطلوب بالتفصيل: نوع المتطوعين، المهارات، مكان النشاط..."></textarea>
      </label>
      <label>عدد الأشخاص المطلوب <input name="needed" type="number" min="1" value="1"></label>
      <label>آخر موعد <input name="deadline" type="date"></label>
      <label>الأولوية
        <select name="priority">
          <option value="normal">عادي</option>
          <option value="urgent">عاجل</option>
        </select>
      </label>
      <button class="btn-primary" type="submit" id="support-submit">فتح الطلب</button>
      <button class="btn-small" type="button" id="support-cancel" hidden>إلغاء التعديل</button>
    </form>` : ''}
    <div class="filter-bar">
      <label>الحالة
        <select id="support-status">
          <option value="">كل الحالات</option>
          <option value="open">مفتوح</option>
          <option value="fulfilled">تم التوفير</option>
          <option value="closed">مغلق</option>
          <option value="cancelled">ملغي</option>
        </select>
      </label>
      <label id="support-branch-filter" hidden>الفرع <select id="support-branch"><option value="">كل الفروع</option></select></label>
    </div>
    <div id="support-notice" class="notice" hidden></div>
    <div id="support-list"><p class="muted">جارٍ التحميل...</p></div>`;

  const notice = document.getElementById('support-notice');
  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  const noticesBox = document.getElementById('support-notifications');
  const form = document.getElementById('support-form');
  const committeeSelect = document.getElementById('support-committee');
  const statusFilter = document.getElementById('support-status');
  const branchFilter = document.getElementById('support-branch');
  const branchWrap = document.getElementById('support-branch-filter');
  const listBox = document.getElementById('support-list');

  // Super Admin may open a request for any committee; HR for any committee of a
  // branch; a supervisor only for their own committee.
  if (canCreate) {
    const { data: committees, error } = await supabase.from('committees')
      .select('id, code, kind, branch_id, branches(name)').order('code');
    if (error) {
      show('تعذر تحميل اللجان');
      return;
    }
    const allowed = isSuperAdmin(profile) ? committees : committees.filter((c) => c.id === profile.committee_id);
    committeeSelect.innerHTML = allowed.map((c) =>
      `<option value="${escapeHtml(c.id)}">${escapeHtml(c.branches?.name ?? '')} - ${escapeHtml(committeeLabel(c.code))}</option>`).join('');
    if (!isSuperAdmin(profile) && allowed.length === 1) {
      committeeSelect.value = allowed[0].id;
      committeeSelect.disabled = true;
    }
    if (manageAll) {
      branchWrap.hidden = false;
      const branches = [...new Map(committees.map((c) => [c.branch_id, c.branches?.name])).entries()];
      branchFilter.innerHTML = '<option value="">كل الفروع</option>'
        + branches.map(([id, name]) => `<option value="${escapeHtml(id)}">${escapeHtml(name ?? '')}</option>`).join('');
      branchFilter.addEventListener('change', () => {
        const branchId = branchFilter.value;
        for (const option of committeeSelect.options) {
          const c = committees.find((x) => x.id === option.value);
          option.hidden = Boolean(branchId && c && c.branch_id !== branchId);
        }
        const firstVisible = [...committeeSelect.options].find((o) => !o.hidden);
        if (firstVisible) committeeSelect.value = firstVisible.value;
      });
    }
  }

  let requests = [];
  let responses = [];

  function renderList() {
    const status = statusFilter.value;
    const branchId = branchWrap.hidden ? '' : branchFilter.value;
    const filtered = requests.filter((r) =>
      (!status || r.status === status) && (!branchId || r.branch_id === branchId));

    if (!filtered.length) {
      listBox.innerHTML = '<p class="muted">لا توجد طلبات دعم حالياً.</p>';
      return;
    }

    listBox.innerHTML = filtered.map((r) => {
      const mine = responses.filter((x) => x.request_id === r.id);
      const approved = mine.filter((x) => x.decision === 'approved');
      const canManage = manageAll || r.created_by === me;
      const isOpen = r.status === 'open';
      const expired = r.deadline && r.deadline < new Date().toISOString().slice(0, 10);
      const myAnswer = mine.find((x) => x.profile_id === me)?.decision;
      const branch = r.committees?.branches?.name ?? '';
      return `
      <div class="panel support-card">
        <div class="feedback-head">
          <strong>${escapeHtml(r.title)}</strong>
          <span class="badge ${r.priority === 'urgent' ? 'suspended' : ''}">${PRIORITY[r.priority] ?? r.priority}</span>
          <span class="badge ${r.status === 'open' ? 'pending' : 'active'}">${STATUS[r.status] ?? r.status}</span>
        </div>
        <p>${escapeHtml(r.details)}</p>
        <div class="muted support-meta">
          <span><i class="fa-solid fa-sitemap"></i> ${escapeHtml(branch)} - ${escapeHtml(committeeLabel(r.committees?.code ?? ''))}</span>
          <span><i class="fa-solid fa-user-plus"></i> ${approved.length} / ${r.needed} متطوع</span>
          ${r.deadline ? `<span><i class="fa-regular fa-calendar"></i> آخر موعد: ${escapeHtml(r.deadline)}</span>` : ''}
          <span><i class="fa-solid fa-user"></i> ${escapeHtml(r.author?.full_name ?? '')}</span>
        </div>

        ${canManage ? `<div class="support-people">
          ${mine.length ? mine.map((x) => `<span class="badge ${x.decision === 'approved' ? 'active' : 'rejected'}">${escapeHtml(x.profiles?.full_name ?? '')}: ${DECISION[x.decision]}</span>`).join('') : '<span class="muted">لا توجد ردود بعد.</span>'}
        </div>` : ''}

        <div class="row-actions">
          ${canRespond && isOpen && !expired ? `
            <button class="btn-small btn-approve support-respond" type="button" data-id="${escapeHtml(r.id)}" data-decision="approved" ${myAnswer === 'approved' ? 'disabled' : ''}>موافق</button>
            <button class="btn-small btn-reject support-respond" type="button" data-id="${escapeHtml(r.id)}" data-decision="rejected" ${myAnswer === 'rejected' ? 'disabled' : ''}>رافض</button>
            ${myAnswer ? `<span class="muted">ردك الحالي: ${DECISION[myAnswer]} (تقدر تغيّره قبل الإغلاق)</span>` : ''}` : ''}
          ${canRespond && !isOpen ? `<span class="muted">الطلب ${STATUS[r.status] ?? r.status}</span>` : ''}
          ${canManage && isOpen ? `
            <button class="btn-small btn-edit support-edit" type="button" data-id="${escapeHtml(r.id)}">تعديل</button>
            <button class="btn-small support-pending" type="button" data-id="${escapeHtml(r.id)}">لم يردوا</button>
            <button class="btn-small btn-edit support-status" type="button" data-id="${escapeHtml(r.id)}" data-status="closed">إغلاق</button>
            <button class="btn-small btn-delete support-status" type="button" data-id="${escapeHtml(r.id)}" data-status="cancelled">إلغاء</button>` : ''}
        </div>
        <div class="support-pending-box" data-box="${escapeHtml(r.id)}"></div>
      </div>`;
    }).join('');
  }

  async function load() {
    try {
      [requests, responses] = await Promise.all([listSupportRequests(), listSupportResponses()]);
      renderList();
    } catch {
      listBox.innerHTML = '<p class="muted">تعذر تحميل طلبات الدعم.</p>';
    }
  }

  async function loadNotifications() {
    try {
      const rows = await listSupportNotifications();
      const unread = rows.filter((n) => !n.read_at && n.link === 'support');
      if (!unread.length) { noticesBox.innerHTML = ''; return; }
      noticesBox.innerHTML = `
        <div class="notice notice-info support-notices">
          ${unread.map((n) => `<div><i class="fa-solid fa-bell"></i> <strong>${escapeHtml(n.title)}</strong> ${escapeHtml(n.body ?? '')}</div>`).join('')}
          <button type="button" class="btn-small" id="support-read-all">تحديد الكل كمقروء</button>
        </div>`;
      document.getElementById('support-read-all').addEventListener('click', async () => {
        await markNotificationsRead().catch(() => {});
        await loadNotifications();
      });
    } catch {
      noticesBox.innerHTML = '';
    }
  }

  const resetForm = () => {
    form?.reset();
    if (form) form.editingId.value = '';
    if (document.getElementById('support-form-title')) document.getElementById('support-form-title').textContent = 'طلب دعم جديد';
    if (document.getElementById('support-submit')) document.getElementById('support-submit').textContent = 'فتح الطلب';
    if (document.getElementById('support-cancel')) document.getElementById('support-cancel').hidden = true;
    if (committeeSelect?.disabled) committeeSelect.value = profile.committee_id;
  };

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const payload = {
      title: String(data.get('title') ?? '').trim(),
      details: String(data.get('details') ?? '').trim(),
      needed: Number(data.get('needed') ?? 1),
      deadline: String(data.get('deadline') ?? ''),
      priority: String(data.get('priority') ?? 'normal')
    };
    const editingId = String(data.get('editingId') ?? '');
    try {
      if (editingId) {
        await updateSupportRequest(editingId, payload);
        show('تم حفظ التعديل', 'success');
      } else {
        await createSupportRequest({ committeeId: committeeSelect.value, ...payload });
        show('تم فتح طلب الدعم', 'success');
      }
      resetForm();
      await load();
    } catch {
      show('تعذر الحفظ - تأكد من صلاحياتك');
    }
  });

  document.getElementById('support-cancel')?.addEventListener('click', resetForm);

  listBox.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    const id = button.dataset.id;

    if (button.classList.contains('support-edit')) {
      const r = requests.find((x) => x.id === id);
      if (!r || !form) return;
      form.editingId.value = r.id;
      form.title.value = r.title;
      form.details.value = r.details;
      form.needed.value = r.needed;
      form.deadline.value = r.deadline ?? '';
      form.priority.value = r.priority;
      document.getElementById('support-form-title').textContent = 'تعديل طلب الدعم';
      document.getElementById('support-submit').textContent = 'حفظ التعديل';
      document.getElementById('support-cancel').hidden = false;
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    if (button.classList.contains('support-pending')) {
      const box = listBox.querySelector(`.support-pending-box[data-box="${id}"]`);
      if (!box) return;
      if (box.dataset.loaded === '1') {
        box.innerHTML = '';
        box.dataset.loaded = '';
        return;
      }
      button.disabled = true;
      try {
        const rows = await listPendingMembers(id);
        box.dataset.loaded = '1';
        box.innerHTML = rows.length
          ? `<div class="muted">لم يردوا (${rows.length}):</div> ` + rows.map((p) => `<span class="badge pending">${escapeHtml(p.full_name)}</span>`).join(' ')
          : '<span class="muted">كل الأعضاء ردوا.</span>';
      } catch {
        show('تعذر تحميل قائمة المنتظرين');
      } finally {
        button.disabled = false;
      }
      return;
    }

    button.disabled = true;
    try {
      if (button.classList.contains('support-respond')) {
        await respondToRequest(id, button.dataset.decision);
      } else if (button.classList.contains('support-status')) {
        if (!window.confirm(`تأكيد ${button.dataset.status === 'closed' ? 'إغلاق' : 'إلغاء'} الطلب؟`)) {
          button.disabled = false;
          return;
        }
        await setSupportStatus(id, button.dataset.status);
      }
      await load();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
      button.disabled = false;
    }
  });

  statusFilter.addEventListener('change', renderList);
  branchFilter.addEventListener('change', renderList);

  await Promise.all([load(), loadNotifications()]);
}
