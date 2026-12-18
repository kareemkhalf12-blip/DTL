import { supabase, isConfigured } from './supabase-client.js';
import { safeNext, safeReturn } from './lib/navigation.js';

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
const chooserBranches = document.getElementById('chooser-branches');
const chooserCommittees = document.getElementById('chooser-committees');
const chooserSelected = document.getElementById('chooser-selected');

function targetAfterLogin() {
  if (!selectedCommittee) return next;
  return safeReturn(
    `committee.html?branch=${encodeURIComponent(selectedCommittee.slug)}&committee=${encodeURIComponent(selectedCommittee.code)}`,
    next
  );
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
    button.textContent = branch.name;
    button.addEventListener('click', () => {
      chooserCommittees.hidden = false;
      chooserCommittees.innerHTML = '';
      for (const c of (committees ?? []).filter((c) => c.branch_id === branch.id)) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'chooser-chip';
        chip.textContent = label(c.code);
        chip.addEventListener('click', () => {
          selectedCommittee = { slug: branch.slug, code: c.code };
          chooserSelected.hidden = false;
          chooserSelected.textContent = `هتدخل على: ${branch.name} - ${label(c.code)}`;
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
