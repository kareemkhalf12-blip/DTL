import test from 'node:test';
import assert from 'node:assert/strict';
import { renderActivityCard, renderBoardMemberCard, renderPharmacyCard, renderCommitteeCard, renderProfileCard } from '../assets/js/lib/render.js';

test('renders title, category and description', () => {
  const html = renderActivityCard({ title: 'قافلة طبية', category: 'قوافل', description: 'وصف', image_url: 'https://x/y.jpg', branches: { name: 'دمنهور' } });
  assert.match(html, /قافلة طبية/);
  assert.match(html, /قوافل/);
  assert.match(html, /دمنهور/);
});

test('board member card escapes name', () => {
  const html = renderBoardMemberCard({ full_name: '<i>اسم</i>', title: 'الرئيس', image_url: null });
  assert.ok(!html.includes('<i>اسم</i>'));
  assert.match(html, /الرئيس/);
});

test('pharmacy card escapes name and shows branch', () => {
  const html = renderPharmacyCard({ name: '<b>صيدلية</b>', description: null, image_url: null, branches: { name: 'كوم حمادة' } });
  assert.ok(!html.includes('<b>صيدلية</b>'));
  assert.match(html, /كوم حمادة/);
});

test('committee card links to the committee page', () => {
  const html = renderCommitteeCard({ branchSlug: 'damanhour', code: 'HR', kind: 'committee' });
  assert.match(html, /committee\.html\?branch=damanhour&amp;committee=HR/);
  assert.match(html, /HR/);
  const ph = renderCommitteeCard({ branchSlug: 'damanhour', code: 'Pharmacy', kind: 'pharmacy' });
  assert.match(ph, /فريق الصيدلة/);
});

test('profile card escapes user values', () => {
  const html = renderProfileCard({
    full_name: '<img src=x onerror=1>', role: 'member',
    branch_name: '<b>فرع</b>', committee_code: 'HR', status: 'active'
  });
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('<b>فرع</b>'));
  assert.match(html, /&lt;img/);
  assert.match(html, /HR/);
});

test('escapes user content (XSS)', () => {
  const html = renderActivityCard({ title: '<script>alert(1)</script>', category: 'قوافل', description: '<b>x</b>', image_url: null });
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<b>x</b>'));
  assert.match(html, /&lt;script&gt;/);
});
