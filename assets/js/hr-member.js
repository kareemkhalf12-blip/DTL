import { supabase, isConfigured } from './supabase-client.js';
import { getOwnProfile, signOut } from './data/profiles.js';
import { countUnreadMessages } from './data/messages.js';
import { subscribeToTable } from './lib/realtime.js';
import { escapeHtml } from './lib/escape.js';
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
  support: async () => (await import('./support-view.js')).renderSupport('tab-support', profile),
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
  const button = event.target.closest('.tab-btn[data-tab]');
  if (button) switchTab(button.dataset.tab);
});

const doLogout = async () => {
  if (isConfigured()) await signOut();
  window.location.href = 'login.html';
};
document.getElementById('logout-btn').addEventListener('click', doLogout);
document.getElementById('sidebar-logout').addEventListener('click', doLogout);

// Sidebar: collapsible to icons on desktop, drawer on mobile/tablet.
const sidebar = document.getElementById('admin-sidebar');
const layout = document.getElementById('member-layout');
document.getElementById('collapse-toggle').addEventListener('click', () => {
  sidebar.classList.toggle('collapsed');
  layout.classList.toggle('sidebar-collapsed');
});
document.getElementById('drawer-toggle').addEventListener('click', () => {
  sidebar.classList.toggle('open');
});
document.addEventListener('click', (event) => {
  const toggle = document.getElementById('drawer-toggle');
  if (!sidebar.classList.contains('open')) return;
  if (sidebar.contains(event.target) || toggle?.contains(event.target)) return;
  sidebar.classList.remove('open');
});

// Unread messages badge, kept live.
async function loadUnread() {
  const badge = document.getElementById('unread-badge');
  try {
    const n = await countUnreadMessages();
    badge.hidden = n === 0;
    badge.textContent = String(n);
  } catch {
    badge.hidden = true;
  }
}
loadUnread();
subscribeToTable('messages', loadUnread);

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
  const avatarHtml = profile.avatar_url
    ? `<img src="${escapeHtml(profile.avatar_url)}" alt="${escapeHtml(profile.full_name)}">`
    : escapeHtml((profile.full_name || 'M').trim().charAt(0).toUpperCase());
  document.getElementById('member-who').innerHTML = `
    <div class="user-profile-chip">
      <div class="avatar-circle">${avatarHtml}</div>
      <div class="user-profile-meta">
        <strong>${escapeHtml(profile.full_name)}</strong>
        <small>عضو HR — ${escapeHtml(profile.branch_name ?? '')}</small>
      </div>
    </div>`;
  tabBar.hidden = false;
  const hash = window.location.hash.slice(1);
  await switchTab(Object.hasOwn(LOADERS, hash) ? hash : 'overview');
}

boot().catch(() => {
  log('error', 'member page failed to load');
  showNotice('حدث خطأ أثناء تحميل الصفحة');
});
