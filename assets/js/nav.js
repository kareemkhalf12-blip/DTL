import { isConfigured, supabase } from './supabase-client.js';

// Shared navigation behaviour for every page:
// - highlight the link of the current page
// - handle logout from any page that has the logout button
const current = (window.location.pathname.split('/').pop() || 'home-page.html').toLowerCase();

for (const link of document.querySelectorAll('.site-nav a')) {
  const href = (link.getAttribute('href') || '').toLowerCase();
  if (href && href === current) {
    link.classList.add('active');
    link.setAttribute('aria-current', 'page');
  }
}

const logoutButton = document.getElementById('logout-btn');
if (logoutButton) {
  logoutButton.addEventListener('click', async () => {
    if (isConfigured()) {
      try {
        await supabase.auth.signOut();
      } catch {
        // redirect anyway - the user can sign in again
      }
    }
    window.location.href = 'login.html';
  });
}

// Theme switcher (dark / light) persisted in localStorage under DTL_THEME
function syncThemeUI(isLight) {
  const icon = document.getElementById('themeToggleIcon');
  const btn = document.getElementById('theme-toggle-btn');
  if (icon) {
    icon.className = isLight ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
  }
  if (btn) {
    btn.setAttribute('aria-label', isLight ? 'تفعيل الوضع الداكن' : 'تفعيل الوضع الفاتح');
    btn.setAttribute('title', isLight ? 'الوضع الداكن' : 'الوضع الفاتح');
  }
}

try {
  const savedTheme = localStorage.getItem('DTL_THEME');
  if (savedTheme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  }
  syncThemeUI(savedTheme === 'light');
} catch {
  syncThemeUI(false);
}

const themeToggleBtn = document.getElementById('theme-toggle-btn');
if (themeToggleBtn) {
  themeToggleBtn.addEventListener('click', () => {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (isLight) {
      document.documentElement.removeAttribute('data-theme');
      try { localStorage.setItem('DTL_THEME', 'dark'); } catch {}
      syncThemeUI(false);
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
      try { localStorage.setItem('DTL_THEME', 'light'); } catch {}
      syncThemeUI(true);
    }
  });
}

// Top reading progress bar across all pages
if (!document.getElementById('dtlProgress')) {
  const bar = document.createElement('div');
  bar.id = 'dtlProgress';
  const fill = document.createElement('span');
  bar.appendChild(fill);
  document.body.prepend(bar);

  const updateProgress = () => {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
    fill.style.transform = `scaleX(${ratio})`;
  };
  window.addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();
}

// HR Committee developer credit pill in every page footer
const footerEl = document.querySelector('footer');
if (footerEl && !footerEl.querySelector('.footer-credit')) {
  const credit = document.createElement('div');
  credit.className = 'footer-credit';
  credit.innerHTML = `
    <div class="credit-pill">
      <i class="fa-solid fa-code"></i>
      <span class="credit-label">تم تصميم وبرمجة هذه المنصة بواسطة</span>
      <span class="credit-name">لجنة الموارد البشرية &nbsp;|&nbsp; HR Committee</span>
    </div>`;
  footerEl.appendChild(credit);
}
