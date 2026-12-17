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
