const ALLOWED_NEXT = ['admin.html', 'dashboard.html', 'committee.html', 'hr.html'];

// Only ever redirect to a known page of this site (?next=... must not become an open redirect).
export function safeNext(value, allowed = ALLOWED_NEXT) {
  return allowed.includes(value) ? value : 'dashboard.html';
}
