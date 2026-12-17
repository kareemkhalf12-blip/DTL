import { escapeHtml } from './escape.js';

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

export function renderCommitteeCard({ branchSlug, code, kind }) {
  const label = kind === 'pharmacy' ? 'فريق الصيدلة' : code;
  const href = `committee.html?branch=${encodeURIComponent(branchSlug)}&amp;committee=${encodeURIComponent(code)}`;
  return `<a class="committee-card${kind === 'pharmacy' ? ' pharmacy' : ''}" href="${href}">${escapeHtml(label)}</a>`;
}
