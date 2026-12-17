import { supabase } from '../supabase-client.js';
import { renderKpiCards } from '../lib/render.js';
import { renderBranchGrid } from './branch-grid.js';

async function count(table, applyFilters = (q) => q) {
  const { count: n, error } = await applyFilters(supabase.from(table).select('*', { count: 'exact', head: true }));
  if (error) throw error;
  return n ?? 0;
}

export async function renderOverview() {
  const panel = document.getElementById('tab-overview');
  panel.innerHTML = '<p class="muted">جارٍ التحميل...</p>';

  const [members, projects, convoyActivities, activities, volunteers] = await Promise.all([
    count('profiles'),
    count('projects'),
    count('activities', (q) => q.eq('category', 'قوافل')),
    count('activities'),
    count('profiles', (q) => q.eq('status', 'active').in('membership_status', ['active', 'volunteer']))
  ]);

  const stats = { members, projects: projects + convoyActivities, achievements: activities, volunteers };

  panel.innerHTML = `
    <h3 class="panel-title">نظرة عامة</h3>
    <div class="kpi-grid">${renderKpiCards(stats)}</div>
    <h3 class="panel-title">الوصول السريع لكل اللجان</h3>
    <div id="overview-branches"></div>`;
  await renderBranchGrid(document.getElementById('overview-branches'));
}
