import { supabase, isConfigured } from './supabase-client.js';
import { getOwnProfile, signOut } from './data/profiles.js';
import { isHrSupervisor } from './lib/permissions.js';
import { renderHrOverview } from './hr/overview.js';
import { log } from './lib/logger.js';

const notice = document.getElementById('notice');
const tabBar = document.getElementById('tab-bar');
const loaded = new Set();
let profile = null;

// Mobile drawer
const hrSidebar = document.getElementById('hr-sidebar');
const hrDrawerToggle = document.getElementById('hr-drawer-toggle');
hrDrawerToggle?.addEventListener('click', (e) => {
  e.stopPropagation();
  hrSidebar.classList.toggle('open');
});
document.addEventListener('click', (e) => {
  if (hrSidebar?.classList.contains('open') && !hrSidebar.contains(e.target) && e.target !== hrDrawerToggle) {
    hrSidebar.classList.remove('open');
  }
});

const showNotice = (message, kind = 'error') => {
  notice.hidden = false;
  notice.className = `notice notice-${kind}`;
  notice.textContent = message;
};

const LOADERS = {
  overview: () => renderHrOverview(profile, showNotice),
  'my-profile': async () => (await import('./profile-editor.js')).renderProfileEditor(document.getElementById('tab-my-profile'), profile),
  members: async () => (await import('./hr/members.js')).renderHrMembers(profile),
  projects: async () => (await import('./activities-admin.js')).renderActivitiesAdmin(profile, 'tab-projects'),
  courses: async () => (await import('./hr/courses.js')).renderCourses(profile),
  feedback: async () => (await import('./admin/feedback.js')).renderFeedbackAdmin(),
  files: async () => (await import('./hr/files.js')).renderHrFiles(profile),
  codes: async () => (await import('./hr/codes.js')).renderCodes(),
  'member-documents': async () => (await import('./hr/member-documents.js')).renderMemberDocuments(),
  'member-notes': async () => (await import('./hr/member-notes.js')).renderMemberNotes(),
  messages: async () => (await import('./messages-view.js')).renderMessages('tab-messages'),
  contact: async () => (await import('./contact-admin.js')).renderContactAdmin('tab-contact'),
  support: async () => (await import('./support-view.js')).renderSupport('tab-support', profile)
};

async function switchTab(name) {
  for (const btn of document.querySelectorAll('.tab-btn')) {
    btn.classList.toggle('active', btn.dataset.tab === name);
  }
  for (const panel of document.querySelectorAll('.tab-panel')) {
    panel.hidden = panel.id !== `tab-${name}`;
  }
  document.getElementById('hr-sidebar')?.classList.remove('open');
  history.replaceState(null, '', `#${name}`);
  if (loaded.has(name)) return;
  const loader = LOADERS[name];
  if (!loader) {
    document.getElementById(`tab-${name}`).innerHTML = '<p class="muted">قريبًا</p>';
    return;
  }
  try {
    await loader(profile);
    loaded.add(name);
  } catch (err) {    showNotice('تعذر تحميل القسم');
    if (location.search.includes('view=')) document.getElementById('notice').textContent += ': ' + (err?.message ?? '');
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
    window.location.replace('login.html?next=hr.html');
    return;
  }
  profile = await getOwnProfile();
  if (!isHrSupervisor(profile)) {
    window.location.replace('dashboard.html');
    return;
  }
  document.getElementById('admin-who').textContent = profile.full_name;
  tabBar.hidden = false;
  const hash = window.location.hash.slice(1);
  await switchTab(Object.hasOwn(LOADERS, hash) ? hash : 'overview');
}

boot().catch(() => {
  log('error', 'hr page failed to load');
  showNotice('حدث خطأ أثناء تحميل الصفحة');
});
