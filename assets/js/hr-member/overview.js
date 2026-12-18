import { listMyDocuments } from '../data/member-documents.js';
import { listMemberNotes } from '../data/member-notes.js';
import { listMyConvoyAssignments } from '../data/activity-members.js';
import { renderStatCards } from '../lib/render.js';

// Home = statistics only. Each card opens its section.
export async function renderMemberOverview(profile) {
  const panel = document.getElementById('tab-overview');
  panel.innerHTML = '<p class="muted">جارٍ التحميل...</p>';

  const [docs, notes, convoys] = await Promise.all([listMyDocuments(), listMemberNotes(), listMyConvoyAssignments()]);

  panel.innerHTML = `
    <h3 class="panel-title">الرئيسية</h3>
    <div class="kpi-grid">${renderStatCards([
      ['عدد المستندات المرفوعة', docs.length],
      ['عدد الملاحظات المرسلة', notes.length],
      ['اللجنة والفرع', `${profile.committee_code ?? 'HR'} - ${profile.branch_name ?? ''}`],
      ['القوافل المشارك فيها', convoys.length]
    ])}</div>`;

  const sections = ['documents', 'notes', 'profile', 'projects'];
  panel.querySelectorAll('.kpi').forEach((card, index) => {
    const target = sections[index];
    if (!target) return;
    card.classList.add('kpi-link');
    card.setAttribute('role', 'link');
    card.setAttribute('tabindex', '0');
    const open = () => document.querySelector(`.tab-btn[data-tab="${target}"]`)?.click();
    card.addEventListener('click', open);
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open();
      }
    });
  });
}
