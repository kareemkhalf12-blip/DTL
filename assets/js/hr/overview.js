import { supabase } from '../supabase-client.js';
import { renderStatCards } from '../lib/render.js';

async function count(table, applyFilters = (q) => q) {
  const { count: n, error } = await applyFilters(supabase.from(table).select('*', { count: 'exact', head: true }));
  if (error) throw error;
  return n ?? 0;
}

export async function renderHrOverview(profile, showNotice) {
  const panel = document.getElementById('tab-overview');
  panel.innerHTML = '<p class="muted">جارٍ التحميل...</p>';
  try {
    // Each card is independent: one failing query shows 0 instead of
    // breaking the whole tab (e.g. a profile without a branch).
    const safe = (p) => p.catch(() => 0);
    const [members, files, notes] = await Promise.all([
      safe(count('profiles', (q) => q.eq('branch_id', profile.branch_id))),
      safe(count('hr_files')),
      safe(count('member_activity_sheet'))
    ]);
    panel.innerHTML = `
      <h3 class="panel-title">نظرة عامة</h3>
      <div class="kpi-grid">${renderStatCards([
        ['عدد الأعضاء', members],
        ['إجمالي الملفات المرفوعة', files],
        ['إجمالي الملاحظات', notes]
      ])}</div>
      <h3 class="panel-title">الاختصارات</h3>
      <div class="team-cta">
        <a class="btn-primary" href="committee.html?branch=${encodeURIComponent(profile.branch_slug ?? '')}&amp;committee=HR">بوابة أعضاء الـ HR</a>
        <a class="btn-primary" href="home-page.html">المنصة الرئيسية</a>
      </div>`;
  } catch {
    showNotice('تعذر تحميل الإحصائيات');
  }
}
