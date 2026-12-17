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
  window.location.href = next;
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
}
