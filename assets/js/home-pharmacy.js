import { isConfigured } from './supabase-client.js';
import { listPharmacyGallery, pharmacyImageUrl } from './data/medicines.js';
import { escapeHtml } from './lib/escape.js';

// Home "معرض الصيدليات": public read-only view of the pharmacies and the
// medicines we took from each one.
async function load() {
  const box = document.getElementById('home-pharmacy-grid');
  const section = document.getElementById('home-pharmacy-gallery');
  if (!box || !section) return;
  if (!isConfigured()) { section.hidden = true; return; }
  try {
    const rows = await listPharmacyGallery();
    section.hidden = rows.length === 0;
    box.innerHTML = rows.map((p) => `
      <div class="pharmacy-card">
        ${p.image_url
          ? `<img class="pharmacy-img" src="${escapeHtml(pharmacyImageUrl(p.image_url))}" alt="${escapeHtml(p.name)}" loading="lazy">`
          : '<span class="pharmacy-placeholder"><i class="fa-solid fa-prescription-bottle-medical"></i></span>'}
        <h3>${escapeHtml(p.name)}</h3>
        ${p.branches?.name ? `<span class="muted">${escapeHtml(p.branches.name)}</span>` : ''}
        <ul class="medicine-list">
          ${(p.medicines ?? []).length
            ? (p.medicines ?? []).map((m) => `<li><i class="fa-solid fa-pills"></i> ${escapeHtml(m.trade_name)}</li>`).join('')
            : '<li class="muted">لا توجد أدوية مسجلة</li>'}
        </ul>
      </div>`).join('');
  } catch {
    section.hidden = true;
  }
}
load();
