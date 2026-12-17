import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('home page uses the shared stylesheet and keeps its sections', () => {
  const html = readFileSync('home-page.html', 'utf8');
  const css = readFileSync('assets/css/style.css', 'utf8');

  assert.match(html, /<link rel="stylesheet" href="assets\/css\/style.css">/);
  assert.match(html, /<nav class="site-nav">/);
  assert.ok(!html.includes('<style>'), 'inline style block removed');

  for (const sel of ['.hero', '.section', '.card', '.branch-card', '.donation-card', '.social-links', '.site-nav']) {
    assert.ok(css.includes(sel), `style.css has ${sel}`);
  }
  for (const label of ['الرئيسية', 'لجان الفريق', 'تسجيل الدخول', 'إنشاء حساب']) {
    assert.ok(html.includes(label), `nav has ${label}`);
  }
});
