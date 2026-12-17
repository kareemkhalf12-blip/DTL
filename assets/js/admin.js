import { supabase, isConfigured } from './supabase-client.js';
import { getOwnProfile, signOut } from './data/profiles.js';
import { isSuperAdmin } from './lib/permissions.js';
import { renderOverview } from './admin/overview.js';

const notice = document.getElementById('notice');
const loaded = new Set();
let profile = null;

export const showAdminNotice = (message, kind = 'error') => {
  notice.hidden = false;
  notice.className = `notice notice-${kind}`;
  notice.textContent = message;
};

const LOADERS = {
  overview: () => renderOverview(),
  titles: async () => (await import('./admin/titles.js')).renderTitles(),
  members: async () => (await import('./admin/members.js')).renderMembers(),
  projects: async () => (await import('./admin/projects.js')).renderProjects(),
  feedback: async () => (await import('./admin/feedback.js')).renderFeedbackAdmin(),
  board: async () => (await import('./admin/board.js')).renderBoard()
};

async function switchTab(name) {
  for (const btn of document.querySelectorAll('.tab-btn')) {
    btn.classList.toggle('active', btn.dataset.tab === name);
  }
  for (const panel of document.querySelectorAll('.tab-panel')) {
    panel.hidden = panel.id !== `tab-${name}`;
  }
  history.replaceState(null, '', `#${name}`);
  if (loaded.has(name)) return;
  const loader = LOADERS[name];
  if (!loader) {
    document.getElementById(`tab-${name}`).innerHTML = '<p class="muted">قريبًا</p>';
    return;
  }
  try {
    await loader(profile);
    loaded.add(name); // only after success, so a failed tab retries on reopen
  } catch {
    showAdminNotice('تعذر تحميل القسم');
  }
}

// A tab that writes data can invalidate another already-loaded tab.
document.addEventListener('admin-data-changed', (event) => {
  const tab = event.detail;
  loaded.delete(tab);
  if (Object.hasOwn(LOADERS, tab) && !document.getElementById(`tab-${tab}`).hidden) switchTab(tab);
});

document.getElementById('tab-bar').addEventListener('click', (event) => {
  const button = event.target.closest('.tab-btn');
  if (button) switchTab(button.dataset.tab);
});

document.getElementById('logout-btn').addEventListener('click', async () => {
  if (isConfigured()) await signOut();
  window.location.href = 'login.html';
});

async function boot() {
  if (!isConfigured()) {
    showAdminNotice('المنصة غير متصلة بقاعدة البيانات بعد');
    return;
  }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    window.location.replace('login.html');
    return;
  }
  profile = await getOwnProfile();
  if (!isSuperAdmin(profile)) {
    window.location.replace('dashboard.html');
    return;
  }
  document.getElementById('admin-who').textContent = profile.full_name;
  document.getElementById('tab-bar').hidden = false;
  const hash = window.location.hash.slice(1);
  await switchTab(Object.hasOwn(LOADERS, hash) ? hash : 'overview');
}

boot().catch(() => showAdminNotice('حدث خطأ أثناء تحميل الصفحة'));
