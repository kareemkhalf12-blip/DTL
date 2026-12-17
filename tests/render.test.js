import test from 'node:test';
import assert from 'node:assert/strict';
import {
  renderActivityCard, renderBoardMemberCard, renderPharmacyCard, renderCommitteeCard,
  renderProfileCard, renderKpiCards, renderProjectCard, renderFeedbackItem, renderBranchCard, renderOffers, renderStatCards
} from '../assets/js/lib/render.js';

test('renders title, category and description', () => {
  const html = renderActivityCard({ title: 'قافلة طبية', category: 'قوافل', description: 'وصف', image_url: 'https://x/y.jpg', branches: { name: 'دمنهور' } });
  assert.match(html, /قافلة طبية/);
  assert.match(html, /قوافل/);
  assert.match(html, /دمنهور/);
});

test('activity card renders a video when present', () => {
  const html = renderActivityCard({ title: 'قافلة', category: 'قوافل', description: null, video_url: 'https://x/v.mp4', image_url: null });
  assert.match(html, /<video/);
  assert.match(html, /https:\/\/x\/v\.mp4/);
  const noVideo = renderActivityCard({ title: 'قافلة', category: 'قوافل' });
  assert.ok(!noVideo.includes('<video'));
});

test('activity card renders its media gallery', () => {
  const html = renderActivityCard({
    title: 'قافلة', category: 'قوافل',
    activity_media: [{ kind: 'image', url: 'https://x/a.jpg' }, { kind: 'video', url: 'https://x/v.mp4' }]
  });
  assert.match(html, /https:\/\/x\/a\.jpg/);
  assert.match(html, /<video/);
  assert.match(html, /https:\/\/x\/v\.mp4/);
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

test('kpi cards escape and show counts', () => {
  const html = renderKpiCards({ members: 10, projects: 3, achievements: 7, volunteers: 5 });
  assert.match(html, /إجمالي الأعضاء/);
  assert.match(html, /10/);
  assert.match(html, /المتطوعين النشطين/);
});

test('stat cards escape labels and show values', () => {
  const html = renderStatCards([['عدد الأعضاء', 5], ['<b>ملف</b>', 3]]);
  assert.match(html, /عدد الأعضاء/);
  assert.match(html, />5</);
  assert.ok(!html.includes('<b>ملف</b>'));
});

test('project card escapes title', () => {
  const html = renderProjectCard({ id: 'p1', title: '<b>مشروع</b>', description: null, project_media: [], project_members: [] });
  assert.ok(!html.includes('<b>مشروع</b>'));
});

test('feedback item escapes message and name', () => {
  const html = renderFeedbackItem({ message: '<script>x</script>', created_at: '2026-01-01', profiles: { full_name: '<i>اسم</i>' } });
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<i>اسم</i>'));
});

test('branch card escapes name and marks the main branch', () => {
  const html = renderBranchCard({ name: '<b>فرع</b>', is_main: true });
  assert.ok(!html.includes('<b>فرع</b>'));
  assert.match(html, /الفرع الرئيسي/);
  assert.ok(!renderBranchCard({ name: 'دمنهور', is_main: false }).includes('الفرع الرئيسي'));
});

test('offers render grouped by provider with escaping', () => {
  const html = renderOffers([
    { provider: 'صيدليات فياض', offer: 'خصم 15' },
    { provider: 'صيدليات فياض', offer: 'خصم 7' },
    { provider: '<b>مركز</b>', offer: 'مجانا' }
  ]);
  assert.equal((html.match(/صيدليات فياض/g) || []).length, 1, 'provider header once');
  assert.match(html, /خصم 15/);
  assert.match(html, /خصم 7/);
  assert.ok(!html.includes('<b>مركز</b>'));
});

test('escapes user content (XSS)', () => {
  const html = renderActivityCard({ title: '<script>alert(1)</script>', category: 'قوافل', description: '<b>x</b>', image_url: null });
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<b>x</b>'));
  assert.match(html, /&lt;script&gt;/);
});
