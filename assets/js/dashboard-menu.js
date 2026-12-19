import { escapeHtml } from './lib/escape.js';

// Sidebar menu for the members/supervisors dashboard of every committee.
// Items are built from the panels that are actually visible for this user,
// so the menu only ever offers what they can open.
const ITEMS = [
  ['profile-card', 'الملف الشخصي', 'fa-id-card'],
  ['approvals-panel', 'طلبات الانضمام', 'fa-user-check'],
  ['activities-admin', 'القوافل والحملات', 'fa-truck-medical'],
  ['board-admin', 'مجلس الإدارة', 'fa-building-columns'],
  ['pharmacies-admin', 'إدارة الصيدليات والأدوية', 'fa-prescription-bottle-medical'],
  ['feedback-panel', 'الآراء والشكاوى', 'fa-comments'],
  ['courses-panel', 'الدورات', 'fa-graduation-cap'],
  ['support-panel', 'الدعم', 'fa-hand-holding-heart'],
  ['discounts-panel', 'الخصومات والرعاة', 'fa-tags'],
  ['contact-panel', 'التواصل والتبرعات', 'fa-address-book'],
  ['hr-upload-panel', 'ملفات HR', 'fa-folder-tree']
];

export function renderDashboardMenu() {
  const toggle = document.getElementById('dash-drawer-toggle');
  const sidebar = document.getElementById('dash-sidebar');
  const menu = document.getElementById('dash-menu');
  if (!toggle || !sidebar || !menu) return;

  const build = () => {
    const visible = ITEMS.filter(([id]) => {
      const el = document.getElementById(id);
      return el && !el.hidden;
    });
    toggle.hidden = visible.length === 0;
    menu.innerHTML = visible.map(([id, label, icon]) =>
      `<button type="button" class="tab-btn" data-target="${id}"><i class="fa-solid ${icon}"></i><span class="label">${escapeHtml(label)}</span></button>`).join('');
  };

  toggle.addEventListener('click', () => {
    if (!sidebar.classList.contains('open')) build();
    sidebar.classList.toggle('open');
  });

  menu.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-target]');
    if (!button) return;
    menu.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === button));
    sidebar.classList.remove('open');
    document.getElementById(button.dataset.target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  document.addEventListener('click', (event) => {
    if (!sidebar.classList.contains('open')) return;
    if (sidebar.contains(event.target) || toggle.contains(event.target)) return;
    sidebar.classList.remove('open');
  });
}
