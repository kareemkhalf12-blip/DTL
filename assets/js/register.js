import { supabase, isConfigured } from './supabase-client.js';
import { validateRegistration } from './lib/validation.js';

const form = document.getElementById('register-form');
const notice = document.getElementById('notice');
const branchSelect = document.getElementById('branch-select');
const committeeSelect = document.getElementById('committee-select');
const codeField = document.getElementById('code-field');
const branchField = branchSelect.closest('label');
const committeeField = committeeSelect.closest('label');
let committees = [];

// Supervisors register with an invite code - it decides their committee.
function syncRoleFields() {
  const isSupervisor = form.querySelector('input[name="role"]:checked').value === 'supervisor';
  codeField.hidden = !isSupervisor;
  codeField.querySelector('input').disabled = !isSupervisor;
  branchField.hidden = isSupervisor;
  committeeField.hidden = isSupervisor;
  branchSelect.disabled = isSupervisor;
  committeeSelect.disabled = isSupervisor;
}

for (const radio of form.querySelectorAll('input[name="role"]')) {
  radio.addEventListener('change', syncRoleFields);
}
syncRoleFields();

const showNotice = (message, kind = 'info') => {
  notice.hidden = false;
  notice.textContent = message;
  notice.className = `notice notice-${kind}`;
};

const committeeLabel = (code) => (code === 'Pharmacy' ? 'فريق الصيدلة' : code);

async function loadBranches() {
  const { data, error } = await supabase.from('branches').select('id, name, is_main').order('is_main', { ascending: false });
  if (error) throw error;
  for (const branch of data) branchSelect.appendChild(new Option(branch.name, branch.id));
}

async function loadCommittees(branchId) {
  committeeSelect.length = 1;
  committees = [];
  if (!branchId) return;
  const { data, error } = await supabase.from('committees').select('id, code, branch_id').eq('branch_id', branchId);
  if (error) throw error;
  committees = data;
  for (const committee of data) committeeSelect.appendChild(new Option(committeeLabel(committee.code), committee.id));
}

branchSelect.addEventListener('change', () => {
  loadCommittees(branchSelect.value).catch(() => showNotice('تعذر تحميل اللجان', 'error'));
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!isConfigured()) return;
  const data = new FormData(form);
  const values = {
    fullName: String(data.get('fullName') ?? ''),
    phone: String(data.get('phone') ?? ''),
    email: String(data.get('email') ?? ''),
    password: String(data.get('password') ?? ''),
    role: String(data.get('role') ?? ''),
    code: String(data.get('code') ?? ''),
    branchId: branchSelect.value,
    committeeId: committeeSelect.value,
    committees
  };

  const result = validateRegistration(values);
  if (!result.ok) {
    showNotice(result.errors.join(' - '), 'error');
    return;
  }

  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  let error;
  try {
    ({ error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: {
          full_name: values.fullName,
          phone: values.phone,
          requested_role: values.role,
          branch_id: values.branchId,
          committee_id: values.committeeId,
          invite_code: values.code
        }
      }
    }));
  } catch {
    error = new Error('signup failed');
  } finally {
    submitButton.disabled = false;
  }

  if (error) {
    showNotice(error.message ? `تعذر إنشاء الحساب: ${error.message}` : 'حدث خطأ أثناء إنشاء الحساب - حاول مرة أخرى', 'error');
    return;
  }

  form.reset();
  committeeSelect.length = 1;
  committees = [];
  syncRoleFields();
  showNotice(
    values.role === 'supervisor'
      ? 'تم إنشاء الحساب - الكود صحيح وحسابك اتفعّل'
      : 'تم إنشاء الحساب - طلبك تحت المراجعة من HR',
    'success'
  );
});

if (!isConfigured()) {
  showNotice('المنصة غير متصلة بقاعدة البيانات بعد', 'error');
  form.querySelector('button[type="submit"]').disabled = true;
} else {
  // Already signed in? Go straight to the dashboard.
  supabase.auth.getSession().then(({ data: { session } }) => {
    if (session) window.location.href = 'dashboard.html';
  });
  loadBranches().catch(() => showNotice('تعذر تحميل الفروع', 'error'));
}
