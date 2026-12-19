import { supabase } from '../supabase-client.js';
import { deleteProfile } from '../data/profiles.js';
import { escapeHtml } from '../lib/escape.js';
import { committeeLabel } from '../lib/labels.js';

const ROLE = { super_admin: 'Super Admin', supervisor: 'مشرف', member: 'عضو' };
const STATUS = { pending: 'قيد المراجعة', active: 'نشط', rejected: 'مرفوض' };
const KIND = { committee: 'لجنة', pharmacy: 'صيدلية' };

async function loadStructure() {
  const [b, c] = await Promise.all([
    supabase.from('branches').select('id, name, slug, is_main').order('is_main', { ascending: false }),
    supabase.from('committees').select('id, branch_id, code, kind').order('code')
  ]);
  if (b.error) throw b.error;
  if (c.error) throw c.error;
  return { branches: b.data, committees: c.data };
}

const notice = (id, message, kind = 'error') => {
  const el = document.getElementById(id);
  if (!el) return;
  el.hidden = false;
  el.className = `notice notice-${kind}`;
  el.textContent = message;
};

// ---------- branches + committees ----------
export async function renderStructureAdmin(containerId) {
  const panel = document.getElementById(containerId);
  panel.innerHTML = `
    <h3 class="panel-title">الفروع واللجان</h3>
    <div id="structure-notice" class="notice" hidden></div>

    <form id="branch-form" class="admin-form">
      <input type="hidden" name="id">
      <h4 id="branch-form-title">إضافة فرع</h4>
      <label>اسم الفرع <input name="name" required></label>
      <label>المعرّف (slug) <input name="slug" required placeholder="komhamada"></label>
      <label class="check-line"><input name="isMain" type="checkbox"> الفرع الرئيسي</label>
      <div class="row-actions">
        <button class="btn-primary" type="submit">حفظ</button>
        <button class="btn-small" type="button" id="branch-cancel" hidden>إلغاء</button>
      </div>
    </form>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>الفرع</th><th>المعرّف</th><th>رئيسي</th><th></th></tr></thead>
      <tbody id="branch-rows"></tbody>
    </table></div>

    <form id="committee-form" class="admin-form" style="margin-top:28px">
      <input type="hidden" name="id">
      <h4 id="committee-form-title">إضافة لجنة</h4>
      <label>الفرع <select name="branchId" id="committee-branch"></select></label>
      <label>الكود <input name="code" required placeholder="HR"></label>
      <label>النوع <select name="kind"><option value="committee">لجنة</option><option value="pharmacy">صيدلية</option></select></label>
      <div class="row-actions">
        <button class="btn-primary" type="submit">حفظ</button>
        <button class="btn-small" type="button" id="committee-cancel" hidden>إلغاء</button>
      </div>
    </form>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>اللجنة</th><th>الفرع</th><th>النوع</th><th></th></tr></thead>
      <tbody id="committee-rows"></tbody>
    </table></div>`;

  let branches = [];
  let committees = [];
  const branchForm = document.getElementById('branch-form');
  const committeeForm = document.getElementById('committee-form');

  const resetBranch = () => {
    branchForm.reset();
    branchForm.id.value = '';
    document.getElementById('branch-form-title').textContent = 'إضافة فرع';
    document.getElementById('branch-cancel').hidden = true;
  };
  const resetCommittee = () => {
    committeeForm.reset();
    committeeForm.id.value = '';
    document.getElementById('committee-form-title').textContent = 'إضافة لجنة';
    document.getElementById('committee-cancel').hidden = true;
  };

  async function load() {
    try {
      ({ branches, committees } = await loadStructure());
      const branchName = (id) => branches.find((b) => b.id === id)?.name ?? '—';
      document.getElementById('branch-rows').innerHTML = branches.map((b) => `
        <tr>
          <td>${escapeHtml(b.name)}</td>
          <td>${escapeHtml(b.slug)}</td>
          <td>${b.is_main ? '✔' : '—'}</td>
          <td>
            <button class="btn-small btn-edit branch-edit" type="button" data-id="${escapeHtml(b.id)}">تعديل</button>
            <button class="btn-small btn-delete branch-delete" type="button" data-id="${escapeHtml(b.id)}">حذف</button>
          </td>
        </tr>`).join('');
      document.getElementById('committee-rows').innerHTML = committees.map((c) => `
        <tr>
          <td>${escapeHtml(committeeLabel(c.code))}</td>
          <td>${escapeHtml(branchName(c.branch_id))}</td>
          <td>${KIND[c.kind] ?? c.kind}</td>
          <td>
            <button class="btn-small btn-edit committee-edit" type="button" data-id="${escapeHtml(c.id)}">تعديل</button>
            <button class="btn-small btn-delete committee-delete" type="button" data-id="${escapeHtml(c.id)}">حذف</button>
          </td>
        </tr>`).join('');
      const current = committeeForm.branchId.value;
      committeeForm.branchId.innerHTML = branches.map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`).join('');
      committeeForm.branchId.value = current || branches[0]?.id || '';
    } catch {
      notice('structure-notice', 'تعذر تحميل الفروع واللجان');
    }
  }

  branchForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(branchForm);
    const row = { name: String(data.get('name') ?? '').trim(), slug: String(data.get('slug') ?? '').trim(), is_main: data.get('isMain') === 'on' };
    try {
      if (row.is_main) await supabase.from('branches').update({ is_main: false }).neq('id', '00000000-0000-0000-0000-000000000000');
      const id = String(data.get('id') ?? '');
      const { error } = id
        ? await supabase.from('branches').update(row).eq('id', id)
        : await supabase.from('branches').insert(row);
      if (error) throw error;
      resetBranch();
      notice('structure-notice', 'تم الحفظ', 'success');
      await load();
    } catch {
      notice('structure-notice', 'تعذر الحفظ - تأكد من صلاحياتك');
    }
  });

  committeeForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(committeeForm);
    const row = { branch_id: String(data.get('branchId') ?? ''), code: String(data.get('code') ?? '').trim(), kind: String(data.get('kind') ?? 'committee') };
    try {
      const id = String(data.get('id') ?? '');
      const { error } = id
        ? await supabase.from('committees').update(row).eq('id', id)
        : await supabase.from('committees').insert(row);
      if (error) throw error;
      resetCommittee();
      notice('structure-notice', 'تم الحفظ', 'success');
      await load();
    } catch {
      notice('structure-notice', 'تعذر الحفظ - تأكد إن الكود مش مكرر في نفس الفرع');
    }
  });

  document.getElementById('branch-cancel').addEventListener('click', resetBranch);
  document.getElementById('committee-cancel').addEventListener('click', resetCommittee);

  panel.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    const id = button.dataset.id;
    if (button.classList.contains('branch-edit')) {
      const b = branches.find((x) => x.id === id);
      branchForm.id.value = b.id;
      branchForm.name.value = b.name;
      branchForm.slug.value = b.slug;
      branchForm.isMain.checked = b.is_main;
      document.getElementById('branch-form-title').textContent = 'تعديل فرع';
      document.getElementById('branch-cancel').hidden = false;
      branchForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (button.classList.contains('committee-edit')) {
      const c = committees.find((x) => x.id === id);
      committeeForm.id.value = c.id;
      committeeForm.branchId.value = c.branch_id;
      committeeForm.code.value = c.code;
      committeeForm.kind.value = c.kind;
      document.getElementById('committee-form-title').textContent = 'تعديل لجنة';
      document.getElementById('committee-cancel').hidden = false;
      committeeForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (button.classList.contains('branch-delete') || button.classList.contains('committee-delete')) {
      if (!window.confirm('حذف نهائي؟ الحذف بيشيل كل المرتبط بيه.')) return;
      button.disabled = true;
      try {
        const table = button.classList.contains('branch-delete') ? 'branches' : 'committees';
        const { error } = await supabase.from(table).delete().eq('id', id);
        if (error) throw error;
        await load();
      } catch {
        notice('structure-notice', 'تعذر الحذف - فيه بيانات مرتبطة');
        button.disabled = false;
      }
    }
  });

  await load();
}

// ---------- accounts ----------
export async function renderAccountsAdmin(containerId) {
  const panel = document.getElementById(containerId);
  panel.innerHTML = `
    <h3 class="panel-title">إدارة الحسابات</h3>
    <p class="muted">تغيير الدور أو الفرع أو اللجنة أو الحالة لأي حساب. (كلمة السر بتتغير برابط استعادة من البريد.)</p>
    <div id="accounts-notice" class="notice" hidden></div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>الاسم</th><th>الدور</th><th>الفرع</th><th>اللجنة</th><th>الحالة</th><th></th></tr></thead>
      <tbody id="account-rows"></tbody>
    </table></div>`;

  let profiles = [];
  let branches = [];
  let committees = [];

  async function load() {
    try {
      ({ branches, committees } = await loadStructure());
      const { data, error } = await supabase.from('profiles')
        .select('id, full_name, role, status, branch_id, committee_id, branches(name), committees(code)')
        .order('full_name');
      if (error) throw error;
      profiles = data;
      document.getElementById('account-rows').innerHTML = profiles.map((p) => `
        <tr data-id="${escapeHtml(p.id)}">
          <td>${escapeHtml(p.full_name)}</td>
          <td><select class="acc-role">${Object.entries(ROLE).map(([v, l]) => `<option value="${v}" ${p.role === v ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
          <td><select class="acc-branch">
            <option value="">بدون</option>
            ${branches.map((b) => `<option value="${escapeHtml(b.id)}" ${p.branch_id === b.id ? 'selected' : ''}>${escapeHtml(b.name)}</option>`).join('')}
          </select></td>
          <td><select class="acc-committee">
            <option value="">بدون</option>
            ${committees.map((c) => `<option value="${escapeHtml(c.id)}" ${p.committee_id === c.id ? 'selected' : ''}>${escapeHtml(committeeLabel(c.code))}</option>`).join('')}
          </select></td>
          <td><select class="acc-status">${Object.entries(STATUS).map(([v, l]) => `<option value="${v}" ${p.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
          <td>
            <button class="btn-small btn-approve acc-save" type="button">حفظ</button>
            <button class="btn-small btn-delete acc-delete" type="button">حذف</button>
          </td>
        </tr>`).join('');
    } catch {
      notice('accounts-notice', 'تعذر تحميل الحسابات');
    }
  }

  panel.addEventListener('click', async (event) => {
    const row = event.target.closest('tr[data-id]');
    if (!row) return;
    const id = row.dataset.id;
    if (event.target.closest('.acc-save')) {
      event.target.disabled = true;
      try {
        const { error } = await supabase.from('profiles').update({
          role: row.querySelector('.acc-role').value,
          branch_id: row.querySelector('.acc-branch').value || null,
          committee_id: row.querySelector('.acc-committee').value || null,
          status: row.querySelector('.acc-status').value
        }).eq('id', id);
        if (error) throw error;
        notice('accounts-notice', 'تم الحفظ', 'success');
      } catch {
        notice('accounts-notice', 'تعذر الحفظ - تأكد من صلاحياتك');
      } finally {
        event.target.disabled = false;
      }
    } else if (event.target.closest('.acc-delete')) {
      if (!window.confirm('حذف الحساب نهائيًا؟')) return;
      try {
        await deleteProfile(id);
        await load();
      } catch {
        notice('accounts-notice', 'تعذر الحذف');
      }
    }
  });

  await load();
}
