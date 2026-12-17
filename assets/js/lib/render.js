import { escapeHtml } from './escape.js';
import { ROLE_LABELS, STATUS_LABELS, committeeLabel } from './labels.js';

// Every renderer returns an HTML string and escapes all database/user values.

export function renderActivityCard(activity) {
  const image = activity.image_url
    ? `<img class="card-img" src="${escapeHtml(activity.image_url)}" alt="${escapeHtml(activity.title)}" loading="lazy">`
    : '';
  const branch = activity.branches?.name
    ? `<span class="card-meta">${escapeHtml(activity.branches.name)}</span>`
    : '';
  return `<div class="card">
    ${image}
    <span class="badge">${escapeHtml(activity.category)}</span>
    <h3>${escapeHtml(activity.title)}</h3>
    ${activity.description ? `<p>${escapeHtml(activity.description)}</p>` : ''}
    ${branch}
  </div>`;
}

export function renderBoardMemberCard(member) {
  const image = member.image_url
    ? `<img class="card-img member-img" src="${escapeHtml(member.image_url)}" alt="${escapeHtml(member.full_name)}" loading="lazy">`
    : '';
  return `<div class="card member-card">
    ${image}
    <h3>${escapeHtml(member.full_name)}</h3>
    ${member.title ? `<p class="card-meta">${escapeHtml(member.title)}</p>` : ''}
  </div>`;
}

export function renderPharmacyCard(pharmacy) {
  const image = pharmacy.image_url
    ? `<img class="card-img" src="${escapeHtml(pharmacy.image_url)}" alt="${escapeHtml(pharmacy.name)}" loading="lazy">`
    : '';
  const branch = pharmacy.branches?.name
    ? `<span class="card-meta">${escapeHtml(pharmacy.branches.name)}</span>`
    : '';
  return `<div class="card">
    ${image}
    <h3>${escapeHtml(pharmacy.name)}</h3>
    ${pharmacy.description ? `<p>${escapeHtml(pharmacy.description)}</p>` : ''}
    ${branch}
  </div>`;
}

export function renderProfileCard(profile) {
  const rows = [
    ['الاسم', profile.full_name],
    ['الدور', ROLE_LABELS[profile.role] ?? profile.role],
    ['الفرع', profile.branch_name ?? '—'],
    ['اللجنة', profile.committee_code ? committeeLabel(profile.committee_code) : '—']
  ];
  return rows
    .map(([label, value]) => `<div><span class="muted">${label}:</span> <strong>${escapeHtml(value)}</strong></div>`)
    .join('')
    + `<span class="badge ${escapeHtml(profile.status)}">${escapeHtml(STATUS_LABELS[profile.status] ?? profile.status)}</span>`;
}

export function renderKpiCards(stats) {
  const items = [
    ['إجمالي الأعضاء', stats.members],
    ['إجمالي البروجيكتات أو القوافل', stats.projects],
    ['إجمالي الإنجازات', stats.achievements],
    ['المتطوعين النشطين', stats.volunteers]
  ];
  return items
    .map(([label, value]) => `<div class="kpi"><span class="kpi-value">${escapeHtml(value ?? 0)}</span><span class="kpi-label">${label}</span></div>`)
    .join('');
}

export function renderProjectCard(project) {
  const media = project.project_media ?? [];
  const cover = media.find((m) => m.kind === 'image');
  const members = project.project_members ?? [];
  return `<div class="card project-card" data-id="${escapeHtml(project.id)}">
    ${cover ? `<img class="card-img" src="${escapeHtml(cover.url)}" alt="${escapeHtml(project.title)}" loading="lazy">` : ''}
    <h3>${escapeHtml(project.title)}</h3>
    ${project.description ? `<p>${escapeHtml(project.description)}</p>` : ''}
    <span class="card-meta">${escapeHtml(media.length)} وسائط · ${escapeHtml(members.length)} عضو</span>
  </div>`;
}

export function renderFeedbackItem(item) {
  return `<div class="feedback-item">
    <div class="feedback-head">
      <strong>${escapeHtml(item.profiles?.full_name ?? 'عضو')}</strong>
      ${item.profiles?.branches?.name ? `<span class="muted">${escapeHtml(item.profiles.branches.name)}</span>` : ''}
      <span class="muted">${escapeHtml(item.created_at ? new Date(item.created_at).toLocaleDateString('ar-EG') : '')}</span>
    </div>
    <p>${escapeHtml(item.message)}</p>
  </div>`;
}

// Rows come ordered by sort_order, so consecutive offers of one provider group together.
export function renderOffers(offers) {
  const groups = [];
  for (const o of offers ?? []) {
    const last = groups.at(-1);
    if (last && last.provider === o.provider) last.offers.push(o.offer);
    else groups.push({ provider: o.provider, offers: [o.offer] });
  }
  return groups.map((g) => `
    <div class="strong">${escapeHtml(g.provider)}</div>
    ${g.offers.map((o) => `<div>${escapeHtml(o)}</div>`).join('')}
    <br/>`).join('');
}

export function renderBranchCard(branch) {
  return `<div class="branch-card">
    ${escapeHtml(branch.name)}
    ${branch.is_main ? '<small>الفرع الرئيسي</small>' : ''}
  </div>`;
}

export function renderCommitteeCard({ branchSlug, code, kind }) {
  const label = kind === 'pharmacy' ? 'فريق الصيدلة' : code;
  const href = `committee.html?branch=${encodeURIComponent(branchSlug)}&amp;committee=${encodeURIComponent(code)}`;
  return `<a class="committee-card${kind === 'pharmacy' ? ' pharmacy' : ''}" href="${href}">${escapeHtml(label)}</a>`;
}
