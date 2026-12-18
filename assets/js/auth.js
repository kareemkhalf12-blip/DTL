import { supabase, isConfigured } from './supabase-client.js';
import { safeNext, safeReturn } from './lib/navigation.js';
import { committeeIcon } from './lib/render.js';
import { escapeHtml } from './lib/escape.js';

const form = document.getElementById('login-form');
const storedReturn = sessionStorage.getItem('DTL_RETURN');
if (storedReturn) sessionStorage.removeItem('DTL_RETURN');
const next = storedReturn
  ? safeReturn(storedReturn, safeNext(new URLSearchParams(window.location.search).get('next')))
  : safeNext(new URLSearchParams(window.location.search).get('next'));
const notice = document.getElementById('notice');

const showNotice = (message, kind = 'error') => {
  notice.hidden = false;
  notice.textContent = message;
  notice.className = `notice notice-${kind}`;
};

// Branch -> committee chooser (same flow as the DTL gateway): the pick only
// decides where to return after login; the account itself is unchanged.
let selectedCommittee = null;
let selectedRoleTarget = null;
const chooserBranches = document.getElementById('chooser-branches');
const chooserCommittees = document.getElementById('chooser-committees');
const chooserSelected = document.getElementById('chooser-selected');
const roleEntryButtons = document.querySelectorAll('#role-entry-grid .role-entry-btn');

for (const btn of roleEntryButtons) {
  btn.addEventListener('click', () => {
    for (const b of roleEntryButtons) {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    }
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    selectedRoleTarget = safeNext(btn.dataset.target);
    notice.hidden = true;
    chooserSelected.hidden = false;
    chooserSelected.textContent = selectedCommittee
      ? `نوع الدخول: ${btn.querySelector('strong').textContent} — اللجنة: ${selectedCommittee.branchName} (${selectedCommittee.label})`
      : `سيتم توجيهك بعد الدخول إلى: ${btn.querySelector('strong').textContent}`;
  });
}

function targetAfterLogin() {
  if (selectedCommittee) {
    return safeReturn(
      `committee.html?branch=${encodeURIComponent(selectedCommittee.slug)}&committee=${encodeURIComponent(selectedCommittee.code)}`,
      selectedRoleTarget || next
    );
  }
  return selectedRoleTarget || next;
}

async function loadChooser() {
  const [{ data: branches }, { data: committees }] = await Promise.all([
    supabase.from('branches').select('id, name, slug').order('is_main', { ascending: false }),
    supabase.from('committees').select('id, branch_id, code, kind')
  ]);
  const label = (code) => (code === 'Pharmacy' ? 'فريق الصيدلة' : code);
  for (const branch of branches ?? []) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chooser-btn';
    button.innerHTML = `<i class="fa-solid fa-location-dot"></i> ${escapeHtml(branch.name)}`;
    button.addEventListener('click', () => {
      for (const b of chooserBranches.querySelectorAll('.chooser-btn')) b.classList.toggle('active', b === button);
      chooserCommittees.hidden = false;
      chooserCommittees.innerHTML = '';
      for (const c of (committees ?? []).filter((c) => c.branch_id === branch.id)) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'chooser-chip';
        chip.innerHTML = `<i class="fa-solid ${committeeIcon(c.code, c.kind)}"></i> ${escapeHtml(label(c.code))}`;
        chip.addEventListener('click', () => {
          for (const ch of chooserCommittees.querySelectorAll('.chooser-chip')) ch.classList.toggle('active', ch === chip);
          selectedCommittee = { slug: branch.slug, code: c.code, branchName: branch.name, label: label(c.code) };
          chooserSelected.hidden = false;
          chooserSelected.textContent = `هتدخل مباشرة على: ${branch.name} - ${label(c.code)}`;
        });
        chooserCommittees.appendChild(chip);
      }
    });
    chooserBranches.appendChild(button);
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!isConfigured()) return;
  if (!selectedRoleTarget) {
    showNotice('يجب اختيار نوع الدخول أولاً: دخول الإشراف أو دخول الأعضاء');
    document.getElementById('role-entry-grid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  const data = new FormData(form);
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  let error;
  try {
    ({ error } = await supabase.auth.signInWithPassword({
      email: String(data.get('email') ?? '').trim(),
      password: String(data.get('password') ?? '')
    }));
  } catch {
    error = new Error('sign in failed');
  } finally {
    submitButton.disabled = false;
  }
  if (error) {
    showNotice('بيانات الدخول غير صحيحة');
    return;
  }
  window.location.href = targetAfterLogin();
});

if (!isConfigured()) {
  showNotice('المنصة غير متصلة بقاعدة البيانات بعد');
  form.querySelector('button[type="submit"]').disabled = true;
} else {
  // submit handler above toggles the button while the request is in flight
  // Already signed in? Go straight to the dashboard.
  supabase.auth.getSession().then(({ data: { session } }) => {
    if (session) window.location.href = next;
  });
  loadChooser().catch(() => {});
}
