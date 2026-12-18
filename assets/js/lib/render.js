import { escapeHtml } from './escape.js';
import { ROLE_LABELS, STATUS_LABELS, committeeLabel } from './labels.js';

// Every renderer returns an HTML string and escapes all database/user values.

const renderMedia = (kind, url, title) => (kind === 'video'
  ? `<video class="card-video" controls preload="metadata" style="width:100%;border-radius:12px;margin-bottom:14px;max-height:260px;background:#000">
       <source src="${escapeHtml(url)}">
     </video>`
  : `<img class="card-img" src="${escapeHtml(url)}" alt="${escapeHtml(title)}" loading="lazy">`);

export function renderActivityCard(activity) {
  const image = activity.image_url ? renderMedia('image', activity.image_url, activity.title) : '';
  const video = activity.video_url ? renderMedia('video', activity.video_url, activity.title) : '';
  const gallery = (activity.activity_media ?? []).length
    ? activity.activity_media.map((m) => renderMedia(m.kind, m.url, activity.title)).join('')
    : '';
  const branch = activity.branches?.name
    ? `<span class="card-meta">${escapeHtml(activity.branches.name)}</span>`
    : '';
  return `<div class="card">
    ${gallery || `${image}${video}`}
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
  const initial = (profile.full_name || 'M').trim().charAt(0).toUpperCase();
  const avatar = profile.avatar_url
    ? `<img src="${escapeHtml(profile.avatar_url)}" alt="${escapeHtml(profile.full_name)}">`
    : escapeHtml(initial);
  const rows = [
    ['الاسم', profile.full_name],
    ['الدور', ROLE_LABELS[profile.role] ?? profile.role],
    ['الفرع', profile.branch_name ?? '—'],
    ['اللجنة', profile.committee_code ? committeeLabel(profile.committee_code) : '—']
  ];
  return `<div class="avatar-circle">${avatar}</div>`
    + rows
      .map(([label, value]) => `<div><span class="muted">${label}:</span> <strong>${escapeHtml(value)}</strong></div>`)
      .join('')
    + `<span class="badge ${escapeHtml(profile.status)}">${escapeHtml(STATUS_LABELS[profile.status] ?? profile.status)}</span>`;
}

export function renderStatCards(items) {
  return items
    .map(([label, value]) => `<div class="kpi"><span class="kpi-value">${escapeHtml(value ?? 0)}</span><span class="kpi-label">${escapeHtml(label)}</span></div>`)
    .join('');
}

export function renderKpiCards(stats) {
  return renderStatCards([
    ['إجمالي الأعضاء', stats.members],
    ['إجمالي القوافل', stats.projects],
    ['إجمالي الأنشطة والحملات', stats.achievements],
    ['المتطوعين النشطين', stats.volunteers]
  ]);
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

// Offers of the same provider are grouped together even if their rows are not adjacent.
export function renderOffers(offers) {
  const groups = new Map();
  for (const o of offers ?? []) {
    if (!groups.has(o.provider)) groups.set(o.provider, []);
    groups.get(o.provider).push(o.offer);
  }
  return [...groups].map(([provider, list]) => `
    <div class="offer-group">
      <div class="strong">${escapeHtml(provider)}</div>
      ${list.map((o) => `<div>${escapeHtml(o)}</div>`).join('')}
    </div>`).join('');
}

export function renderBranchCard(branch) {
  return `<div class="branch-card">
    ${escapeHtml(branch.name)}
    ${branch.is_main ? '<small>الفرع الرئيسي</small>' : ''}
  </div>`;
}

const COMMITTEE_ICONS = {
  HR: 'fa-users-gear',
  PR: 'fa-bullhorn',
  Media: 'fa-photo-film',
  Medical: 'fa-truck-medical',
  Scientific: 'fa-book-medical',
  Training: 'fa-chalkboard-user',
  IT: 'fa-laptop-code',
  FR: 'fa-coins',
  OC: 'fa-handshake',
  Pharmacy: 'fa-prescription-bottle-medical'
};

export function committeeIcon(code, kind) {
  if (kind === 'pharmacy') return 'fa-prescription-bottle-medical';
  return COMMITTEE_ICONS[code] ?? 'fa-sitemap';
}

export function renderCommitteeCard({ branchSlug, code, kind }) {
  const label = kind === 'pharmacy' ? 'فريق الصيدلة' : code;
  const icon = committeeIcon(code, kind);
  const href = `committee.html?branch=${encodeURIComponent(branchSlug)}&amp;committee=${encodeURIComponent(code)}`;
  return `<a class="committee-card${kind === 'pharmacy' ? ' pharmacy' : ''}" href="${href}">
    <span class="committee-card-icon"><i class="fa-solid ${icon}"></i></span>
    <span class="committee-card-title">${escapeHtml(label)}</span>
    <span class="committee-card-sub">الإشراف والأعضاء <i class="fa-solid fa-arrow-left"></i></span>
  </a>`;
}
