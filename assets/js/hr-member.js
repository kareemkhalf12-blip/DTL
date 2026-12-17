import { supabase, isConfigured } from './supabase-client.js';
import { getOwnProfile, signOut } from './data/profiles.js';
import { log } from './lib/logger.js';

const notice = document.getElementById('notice');
const tabBar = document.getElementById('tab-bar');
const loaded = new Set();
let profile = null;

const showNotice = (message, kind = 'error') => {
  notice.hidden = false;
  notice.className = `notice notice-${kind}`;
  notice.textContent = message;
};

const LOADERS = {
  overview: async () => (await import('./hr-member/overview.js')).renderMemberOverview(profile),
  projects: async () => (await import('./hr-member/projects.js')).renderMyConvoys(),
  profile: async () => (await import('./hr-member/profile.js')).renderMyProfile(profile),
  documents: async () => (await import('./hr-member/documents.js')).renderMyDocuments(),
  notes: async () => (await import('./hr-member/notes.js')).renderMyNotes(),
  courses: async () => (await import('./hr-member/courses.js')).renderMemberCourses(),
  messages: async () => (await import('./messages-view.js')).renderMessages('tab-messages')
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
  try {
    await LOADERS[name](profile);
    loaded.add(name);
  } catch {
    showNotice('تعذر تحميل القسم');
  }
}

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
    showNotice('المنصة غير متصلة بقاعدة البيانات بعد');
    return;
  }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    window.location.replace('login.html?next=dashboard.html');
    return;
  }
  profile = await getOwnProfile();
  if (!profile || profile.role !== 'member') {
    window.location.replace('dashboard.html');
    return;
  }
  if (profile.committee_code !== 'HR') {
    window.location.replace('dashboard.html');
    return;
  }
  document.getElementById('member-who').textContent = profile.full_name;
  tabBar.hidden = false;
  const hash = window.location.hash.slice(1);
  await switchTab(Object.hasOwn(LOADERS, hash) ? hash : 'overview');
}

boot().catch(() => {
  log('error', 'member page failed to load');
  showNotice('حدث خطأ أثناء تحميل الصفحة');
});
