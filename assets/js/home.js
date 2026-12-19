import { isConfigured } from './supabase-client.js';
import { listActivities } from './data/activities.js';
import { listBoardMembers } from './data/board-members.js';
import { listPharmacies } from './data/pharmacies.js';
import { listBranches } from './data/branches.js';
import { getImpactStats } from './data/impact.js';
import { getAboutSettings } from './data/about.js';
import { renderActivityCard, renderBoardMemberCard, renderPharmacyCard, renderBranchCard } from './lib/render.js';
import { latestBoardYear } from './lib/board.js';
import { subscribeToTable } from './lib/realtime.js';
import { getContactSettings, getDonationSettings, sendContactMessage } from './data/contact.js';
import { listHomeSponsors, discountImageUrl } from './data/discounts.js';
import { escapeHtml } from './lib/escape.js';

const EMPTY_ACTIVITIES = '<div class="card">لا توجد أنشطة منشورة بعد</div>';
const EMPTY_BOARD = '<div class="card">لا يوجد أعضاء مجلس منشورون بعد</div>';
const EMPTY_PHARMACIES = '<div class="card">لا توجد صيدليات منشورة بعد</div>';

async function loadImpactStats() {
  if (!isConfigured()) return;
  try {
    const [stats, about] = await Promise.all([getImpactStats(), getAboutSettings()]);
    if (stats) {
      const els = {
        'stat-beneficiaries': stats.beneficiaries,
        'stat-volunteers': stats.volunteers,
        'stat-activities': stats.activities,
        'stat-branches': stats.branches,
        'trust-beneficiaries': stats.beneficiaries,
        'trust-volunteers': stats.volunteers,
        'trust-activities': stats.activities,
        'trust-branches': stats.branches,
        'ticker-beneficiaries': stats.beneficiaries,
        'ticker-volunteers': stats.volunteers,
        'ticker-activities': stats.activities,
        'ticker-branches': stats.branches
      };
      for (const [id, val] of Object.entries(els)) {
        for (const el of document.querySelectorAll(`[data-stat="${id}"]`)) {
          el.textContent = val;
        }
      }
    }
    if (about) {
      const titleEl = document.getElementById('about-title');
      const subtitleEl = document.getElementById('about-subtitle');
      const contentEl = document.getElementById('about-content');
      if (titleEl) titleEl.textContent = about.title;
      if (subtitleEl) subtitleEl.textContent = about.subtitle;
      if (contentEl) {
        // preserve stats grid inside about-content
        const statsGrid = contentEl.querySelector('.stats-grid');
        const statsHtml = statsGrid ? statsGrid.outerHTML : '';
        contentEl.innerHTML = escapeHtml(about.content) + statsHtml;
      }
    }
  } catch { /* ignore */ }
}

async function loadActivities() {
  const container = document.getElementById('activities');
  if (!isConfigured()) {
    container.innerHTML = EMPTY_ACTIVITIES;
    return;
  }
  try {
    const activities = await listActivities();
    container.innerHTML = activities.length
      ? activities.map(renderActivityCard).join('')
      : EMPTY_ACTIVITIES;
  } catch {
    container.innerHTML = '<div class="card">تعذر تحميل الأنشطة</div>';
  }
}

async function loadBoardMembers() {
  const container = document.getElementById('board-members');
  if (!isConfigured()) {
    container.innerHTML = EMPTY_BOARD;
    return;
  }
  try {
    const rows = await listBoardMembers();
    const year = latestBoardYear(rows);
    const shown = year === null ? rows : rows.filter((r) => r.year === year);
    container.innerHTML = shown.length
      ? shown.map(renderBoardMemberCard).join('')
      : EMPTY_BOARD;
  } catch {
    container.innerHTML = '<div class="card">تعذر تحميل أعضاء المجلس</div>';
  }
}

async function loadPharmacies() {
  const container = document.getElementById('pharmacies');
  if (!isConfigured()) {
    container.innerHTML = EMPTY_PHARMACIES;
    return;
  }
  try {
    const pharmacies = await listPharmacies();
    container.innerHTML = pharmacies.length
      ? pharmacies.map(renderPharmacyCard).join('')
      : EMPTY_PHARMACIES;
  } catch {
    container.innerHTML = '<div class="card">تعذر تحميل الصيدليات</div>';
  }
}

async function loadBranches() {
  const container = document.getElementById('branches');
  if (!isConfigured()) return;
  try {
    const branches = await listBranches();
    container.innerHTML = branches.map(renderBranchCard).join('');
  } catch {
    // keep the static fallback below the section
  }
}

loadActivities();
loadBoardMembers();
loadPharmacies();
loadBranches();
loadImpactStats();

// live updates while the page is open
subscribeToTable('activities', loadActivities);
subscribeToTable('board_members', loadBoardMembers);
subscribeToTable('pharmacies', loadPharmacies);

// ---------- Interactive UI enhancements ----------

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove('show'), 3500);
}

// FAQ accordion
for (const btn of document.querySelectorAll('.faq-item .faq-question')) {
  btn.addEventListener('click', () => {
    const item = btn.closest('.faq-item');
    const wasActive = item.classList.contains('active');
    for (const el of document.querySelectorAll('.faq-item.active')) {
      el.classList.remove('active');
    }
    if (!wasActive) item.classList.add('active');
  });
}

// Testimonials slider
const tstCards = [...document.querySelectorAll('#tstViewport .tst-card')];
const tstDotsBox = document.getElementById('tstDots');
let tstIndex = 0;

function showTestimonial(nextIndex) {
  if (!tstCards.length) return;
  tstIndex = (nextIndex + tstCards.length) % tstCards.length;
  tstCards.forEach((card, i) => card.classList.toggle('active', i === tstIndex));
  if (tstDotsBox) {
    [...tstDotsBox.children].forEach((dot, i) => dot.classList.toggle('active', i === tstIndex));
  }
}

if (tstCards.length && tstDotsBox) {
  tstDotsBox.innerHTML = tstCards
    .map((_, i) => `<button type="button" class="tst-dot${i === 0 ? ' active' : ''}" aria-label="شهادة ${i + 1}"></button>`)
    .join('');
  [...tstDotsBox.children].forEach((dot, i) => dot.addEventListener('click', () => showTestimonial(i)));
  document.getElementById('tstPrev')?.addEventListener('click', () => showTestimonial(tstIndex - 1));
  document.getElementById('tstNext')?.addEventListener('click', () => showTestimonial(tstIndex + 1));
}

// Donation amount chips
const amountChips = document.querySelectorAll('#donationAmounts .amount-chip');
for (const chip of amountChips) {
  chip.addEventListener('click', () => {
    amountChips.forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    const subject = document.getElementById('userSubject');
    const message = document.getElementById('userMessage');
    if (subject) subject.value = 'تبرع ودعم';
    if (message) {
      const amount = chip.dataset.amount;
      message.value = amount
        ? `أرغب في المساهمة بمبلغ ${amount} ج.م لدعم القوافل الطبية.`
        : 'أرغب في المساهمة لدعم القوافل الطبية.';
    }
  });
}

// Direct contact form & WhatsApp
const contactForm = document.getElementById('directContactForm');
if (contactForm) {
  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await sendContactMessage({
        name: document.getElementById('userName')?.value.trim() ?? '',
        contact: document.getElementById('userContact')?.value.trim() ?? '',
        subject: document.getElementById('userSubject')?.value ?? '',
        message: document.getElementById('userMessage')?.value.trim() ?? ''
      });
      showToast('تم استلام رسالتك بنجاح! سيتواصل معك فريق DTL قريباً.');
      contactForm.reset();
    } catch {
      showToast('تعذر إرسال الرسالة - حاول مرة أخرى أو استخدم واتساب.');
    }
  });
}

// Contact + donation details come from the database (managed by Super Admin / HR / FR).
async function loadContact() {
  if (!isConfigured()) return;
  try {
    const [contact, donation] = await Promise.all([getContactSettings(), getDonationSettings()]);
    if (contact) {
      if (contact.whatsapp_url) document.getElementById('contact-whatsapp')?.setAttribute('href', contact.whatsapp_url);
      if (contact.email) document.getElementById('contact-email').textContent = contact.email;
      if (contact.location) document.getElementById('contact-location').textContent = contact.location;
    }
    if (donation) {
      const box = document.getElementById('donation-numbers');
      if (box) {
        box.innerHTML = [
          ['فودافون كاش', donation.vodafone_cash],
          ['إنستاباي', donation.instapay],
          ['خط التواصل', donation.hotline],
          ['الحساب', donation.bank_name]
        ].filter(([, v]) => v)
          .map(([k, v]) => `<span class="donation-number"><strong>${k}:</strong> ${escapeHtml(v)}</span>`).join('');
      }
      const note = document.getElementById('donation-note-text');
      if (note && donation.note) note.textContent = donation.note;
    }
  } catch {
    // keep the static content
  }
}
loadContact();

// Sponsors: only the discounts/partners the FR supervisor marked for the home page.
async function loadSponsors() {
  const box = document.getElementById('home-sponsors-grid');
  if (!box || !isConfigured()) return;
  try {
    const rows = await listHomeSponsors();
    document.getElementById('home-sponsors').hidden = rows.length === 0;
    box.innerHTML = rows.map((s) => `
      <div class="sponsor-card">
        ${s.image_url
          ? `<img class="sponsor-img" src="${escapeHtml(discountImageUrl(s.image_url))}" alt="${escapeHtml(s.provider)}" loading="lazy">`
          : `<span class="sponsor-placeholder"><i class="fa-solid fa-handshake-angle"></i></span>`}
        <span class="sponsor-name">${escapeHtml(s.provider)}</span>
      </div>`).join('');
  } catch {
    document.getElementById('home-sponsors').hidden = true;
  }
}
loadSponsors();

document.getElementById('sendWhatsAppBtn')?.addEventListener('click', () => {
  const name = document.getElementById('userName')?.value.trim() || 'زائر';
  const subject = document.getElementById('userSubject')?.value || 'استفسار';
  const msg = document.getElementById('userMessage')?.value.trim() || 'مرحباً فريق DTL';
  const text = encodeURIComponent(`الاسم: ${name}\nالموضوع: ${subject}\nالرسالة: ${msg}`);
  window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
});

// Scroll-to-top button
const scrollTopBtn = document.getElementById('scrollTopBtn');
if (scrollTopBtn) {
  window.addEventListener('scroll', () => {
    scrollTopBtn.classList.toggle('show', window.scrollY > 360);
  }, { passive: true });
  scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}
