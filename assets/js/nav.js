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
