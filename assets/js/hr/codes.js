import { supabase } from '../supabase-client.js';
import { listCodes, createCode, deleteCode } from '../data/codes.js';
import { escapeHtml } from '../lib/escape.js';
import { committeeLabel } from '../lib/labels.js';

// crypto-strength code (no ambiguous characters)
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const generateCode = () => 'DTL-' + [...crypto.getRandomValues(new Uint8Array(8))]
  .map((b) => ALPHABET[b % ALPHABET.length]).join('');

export async function renderCodes(containerId = 'tab-codes') {
  const panel = document.getElementById(containerId);
  panel.innerHTML = `
    <h3 class="panel-title">أكواد المشرفين</h3>
    <form id="code-form" class="admin-form">
      <label>اللجنة <select name="committeeId" id="code-committee"></select></label>
      <label>نوع الحساب
        <select name="targetRole">
          <option value="supervisor">مشرف</option>
          <option value="member">عضو</option>
        </select>
      </label>
      <label>الكود <input name="code" value="${generateCode()}" required></label>
      <label>أقصى عدد للاستخدام <input name="maxUses" type="number" min="1" value="1"></label>
      <label>تاريخ انتهاء الكود <input name="expiresAt" type="date"></label>
      <button class="btn-primary" type="submit">إنشاء الكود</button>
    </form>
    <div id="codes-notice" class="notice" hidden></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الكود</th><th>اللجنة</th><th>النوع</th><th>الاستخدام</th><th>الانتهاء</th><th></th></tr></thead>
        <tbody id="code-rows"></tbody>
      </table>
    </div>
    <p id="codes-empty" class="muted" hidden>لا توجد أكواد</p>`;

  const form = document.getElementById('code-form');
  const rows = document.getElementById('code-rows');
  const notice = document.getElementById('codes-notice');
  const empty = document.getElementById('codes-empty');

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  const committeeSelect = document.getElementById('code-committee');
  const { data: committees, error } = await supabase
    .from('committees')
    .select('id, code, kind, branches(name)')
    .order('code');
  if (error) {
    show('تعذر تحميل اللجان');
    return;
  }
  for (const c of committees) {
    committeeSelect.appendChild(new Option(`${c.branches?.name ?? ''} - ${committeeLabel(c.code)}`, c.id));
  }

  async function load() {
    rows.innerHTML = '';
    try {
      const codes = await listCodes();
      empty.hidden = codes.length > 0;
      for (const c of codes) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><strong>${escapeHtml(c.code)}</strong></td>
          <td>${escapeHtml(c.committees?.branches?.name ?? '')} - ${escapeHtml(committeeLabel(c.committees?.code ?? ''))}</td>
          <td>${c.target_role === 'supervisor' ? 'مشرف' : 'عضو'}</td>
          <td>${escapeHtml(c.used_count)} / ${escapeHtml(c.max_uses)}</td>
          <td>${escapeHtml(c.expires_at ? new Date(c.expires_at).toLocaleDateString('ar-EG') : 'بدون انتهاء')}</td>
          <td><button class="btn-small btn-delete code-remove" type="button" data-id="${escapeHtml(c.id)}">حذف</button></td>`;
        rows.appendChild(tr);
      }
    } catch {
      show('تعذر تحميل الأكواد');
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const expires = String(data.get('expiresAt') ?? '');
    try {
      await createCode({
        committeeId: String(data.get('committeeId') ?? ''),
        targetRole: String(data.get('targetRole') ?? 'supervisor'),
        code: String(data.get('code') ?? '').trim(),
        maxUses: Number(data.get('maxUses') ?? 1),
        expiresAt: expires ? new Date(`${expires}T23:59:59`).toISOString() : null
      });
      form.code.value = generateCode();
      show('تم إنشاء الكود', 'success');
      await load();
    } catch {
      show('تعذر إنشاء الكود - تأكد من صلاحياتك أو إن الكود مش مكرر');
    }
  });

  rows.addEventListener('click', async (event) => {
    const button = event.target.closest('.code-remove');
    if (!button) return;
    if (!window.confirm('حذف الكود؟')) return;
    try {
      await deleteCode(button.dataset.id);
      await load();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  await load();
}
