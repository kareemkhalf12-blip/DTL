const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

// Use on every value that goes into innerHTML.
export const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => MAP[ch]);
