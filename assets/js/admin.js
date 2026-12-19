import { supabase, isConfigured } from './supabase-client.js';
import { getOwnProfile } from './data/profiles.js';
import { isSuperAdmin } from './lib/permissions.js';
import { renderOverview } from './admin/overview.js';
import { escapeHtml } from './lib/escape.js';
import { log } from './lib/logger.js';

const notice = document.getElementById('notice');
const tabBar = document.getElementById('tab-bar');
const layout = document.querySelector('.admin-layout');

// The sidebar only makes sense once the user is a verified Super Admin.
const setSidebar = (visible) => {
  document.getElementById('admin-sidebar').hidden = !visible;
  layout?.classList.toggle('admin-layout-single', !visible);
};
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
  'team-projects': async () => (await import('./projects-admin.js')).renderProjectsAdmin('tab-team-projects'),
  'admin-codes': async () => (await import('./hr/codes.js')).renderCodes('tab-admin-codes'),
  contact: async () => (await import('./contact-admin.js')).renderContactAdmin('tab-contact'),
  content: async () => (await import('./admin/content.js')).renderContentAdmin('tab-content'),
  support: async () => (await import('./support-view.js')).renderSupport('tab-support', profile),
  'quick-access': async () => (await import('./quick-access.js')).renderQuickAccess('tab-quick-access'),
  discounts: async () => (await import('./discounts-admin.js')).renderDiscountsAdmin('tab-discounts', profile),
  structure: async () => (await import('./admin/manage.js')).renderStructureAdmin('tab-structure'),
  accounts: async () => (await import('./admin/manage.js')).renderAccountsAdmin('tab-accounts'),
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
  document.getElementById('admin-sidebar').classList.remove('open');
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

// Mobile: the sidebar is a drawer opened by the hamburger and closed on pick/outside click.
const sidebar = document.getElementById('admin-sidebar');
const drawerToggle = document.getElementById('admin-drawer-toggle');
drawerToggle.addEventListener('click', () => {
  sidebar.classList.toggle('open');
});
document.addEventListener('click', (e) => {
  if (!sidebar.classList.contains('open')) return;
  // the click may land on the icon inside the button, not the button itself
  if (sidebar.contains(e.target) || drawerToggle.contains(e.target)) return;
  sidebar.classList.remove('open');
});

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

// The Super Admin entry box: login / create account when there is no session.
function renderAuthBox() {
  tabBar.hidden = true;
  setSidebar(false);
  document.getElementById('tab-overview').innerHTML = `
    <div class="panel admin-auth-box">
      <h3 class="auth-title">الإدارة العليا</h3>
      <p class="muted">سجّل الدخول بحساب الإدارة أو أنشئ حساب جديد.</p>
      <div class="team-cta">
        <a class="btn-primary" href="login.html?next=admin.html">تسجيل الدخول</a>
        <a class="btn-primary" href="register.html">إنشاء حساب</a>
      </div>
    </div>`;
}

function renderNoAccess(p) {
  tabBar.hidden = true;
  setSidebar(false);
  document.getElementById('tab-overview').innerHTML = `
    <div class="panel admin-auth-box">
      <h3>${escapeHtml(p.full_name)}</h3>
      <p>حسابك مسجّل لكنه ليس Super Admin أو لسه قيد المراجعة.</p>
      <p class="muted">الدور: ${escapeHtml(p.role)} - الحالة: ${escapeHtml(p.status)}</p>
      <div class="team-cta">
        <a class="btn-primary" href="dashboard.html">لوحة التحكم</a>
        <button id="no-access-logout" class="nav-button" type="button">تسجيل الخروج</button>
      </div>
    </div>`;
  document.getElementById('no-access-logout').addEventListener('click', async () => {
    await signOut();
    window.location.href = 'login.html?next=admin.html';
  });
}

async function boot() {
  if (!isConfigured()) {
    showAdminNotice('المنصة غير متصلة بقاعدة البيانات بعد');
    return;
  }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    renderAuthBox();
    return;
  }
  profile = await getOwnProfile();
  if (!isSuperAdmin(profile)) {
    renderNoAccess(profile);
    return;
  }
  tabBar.hidden = false;
  setSidebar(true);
  document.getElementById('admin-who').textContent = profile.full_name;
  document.getElementById('tab-bar').hidden = false;
  // A forgotten Quick Access session would keep the whole platform read-only.
  await supabase.rpc('end_quick_access').catch(() => {});
  const hash = window.location.hash.slice(1);
  await switchTab(Object.hasOwn(LOADERS, hash) ? hash : 'overview');
}

boot().catch(() => {
  log('error', 'admin page failed to load');
  showAdminNotice('حدث خطأ أثناء تحميل الصفحة');
});
