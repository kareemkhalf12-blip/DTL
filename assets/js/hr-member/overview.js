import { listMyDocuments } from '../data/member-documents.js';
import { listMemberNotes } from '../data/member-notes.js';
import { listMyConvoyAssignments } from '../data/activity-members.js';
import { renderStatCards } from '../lib/render.js';
import { escapeHtml } from '../lib/escape.js';

export async function renderMemberOverview(profile) {
  const panel = document.getElementById('tab-overview');
  panel.innerHTML = '<p class="muted">جارٍ التحميل...</p>';

  const [docs, notes, convoys] = await Promise.all([listMyDocuments(), listMemberNotes(), listMyConvoyAssignments()]);

  const latestDocs = docs.slice(0, 5).map((d) => `
    <div class="feedback-item">
      <div class="feedback-head">
        <strong>${escapeHtml(d.title)}</strong>
        <span class="muted">${escapeHtml(new Date(d.created_at).toLocaleDateString('ar-EG'))}</span>
      </div>
      <span class="badge ${d.status === 'seen' ? 'active' : 'pending'}">${d.status === 'seen' ? 'تم الاطلاع' : 'مرسل'}</span>
    </div>`).join('') || '<p class="muted">لا توجد ملفات</p>';

  const latestNotes = notes.slice(0, 5).map((n) => `
    <div class="feedback-item">
      <div class="feedback-head">
        <strong>${escapeHtml(n.subject)}</strong>
        <span class="badge ${n.status === 'replied' ? 'active' : 'pending'}">${n.status === 'replied' ? 'تم الرد' : 'مرسلة'}</span>
      </div>
      <p>${escapeHtml(n.body)}</p>
      ${(n.note_replies ?? []).map((r) => `<div class="reply-line"><i class="fa-solid fa-reply"></i> ${escapeHtml(r.body)}</div>`).join('')}
    </div>`).join('') || '<p class="muted">لا توجد ملاحظات</p>';

  panel.innerHTML = `
    <div class="kpi-grid">${renderStatCards([
      ['عدد المستندات المرفوعة', docs.length],
      ['عدد الملاحظات المرسلة', notes.length],
      ['اللجنة والفرع', `${profile.committee_code ?? 'HR'} - ${profile.branch_name ?? ''}`],
      ['القوافل المشارك فيها', convoys.length]
    ])}</div>
    <div class="overview-columns">
      <div>
        <h3 class="panel-title">آخر الملفات <button type="button" class="btn-small btn-edit" data-goto="documents">الكل</button></h3>
        ${latestDocs}
      </div>
      <div>
        <h3 class="panel-title">آخر الملاحظات والردود <button type="button" class="btn-small btn-edit" data-goto="notes">الكل</button></h3>
        ${latestNotes}
      </div>
    </div>`;

  for (const el of panel.querySelectorAll('[data-goto]')) {
    el.addEventListener('click', () => document.querySelector(`.tab-btn[data-tab="${el.dataset.goto}"]`)?.click());
  }
}
