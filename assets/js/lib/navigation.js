const ALLOWED_NEXT = ['admin.html', 'dashboard.html', 'committee.html', 'hr.html'];

// Only ever redirect to a known page of this site (?next=... must not become an open redirect).
export function safeNext(value, allowed = ALLOWED_NEXT) {
  return allowed.includes(value) ? value : 'dashboard.html';
}

// Return URL after login: only a committee page with a plain key=value query.
export function safeReturn(value, fallback = 'dashboard.html') {
  if (typeof value === 'string'
      && /^committee\.html\?[A-Za-z0-9&=._%-]+$/.test(value)
      && !value.includes('//')) {
    return value;
  }
  return fallback;
}
