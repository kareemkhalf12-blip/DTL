import { supabase } from '../supabase-client.js';
import { renderKpiCards, renderCommitteeCard } from '../lib/render.js';
import { escapeHtml } from '../lib/escape.js';

async function count(table, applyFilters = (q) => q) {
  const { count: n, error } = await applyFilters(supabase.from(table).select('*', { count: 'exact', head: true }));
  if (error) throw error;
  return n ?? 0;
}

export async function renderOverview() {
  const panel = document.getElementById('tab-overview');
  panel.innerHTML = '<p class="muted">جارٍ التحميل...</p>';

  const [members, projects, convoyActivities, activities, volunteers, branchesResult, committeesResult] = await Promise.all([
    count('profiles'),
    count('projects'),
    count('activities', (q) => q.eq('category', 'قوافل')),
    count('activities'),
    count('profiles', (q) => q.eq('status', 'active').in('membership_status', ['active', 'volunteer'])),
    supabase.from('branches').select('id, name, slug, is_main').order('is_main', { ascending: false }),
    supabase.from('committees').select('id, branch_id, code, kind')
  ]);
  if (branchesResult.error) throw branchesResult.error;
  if (committeesResult.error) throw committeesResult.error;

  const stats = { members, projects: projects + convoyActivities, achievements: activities, volunteers };

  const quick = branchesResult.data.map((branch) => {
    const list = committeesResult.data.filter((c) => c.branch_id === branch.id);
    return `<div class="panel branch-block">
      <h3>${escapeHtml(branch.name)}</h3>
      <div class="committee-grid">
        ${list.map((c) => renderCommitteeCard({ branchSlug: branch.slug, code: c.code, kind: c.kind })).join('')}
      </div>
    </div>`;
  }).join('');

  panel.innerHTML = `
    <h3 class="panel-title">نظرة عامة</h3>
    <div class="kpi-grid">${renderKpiCards(stats)}</div>
    <h3 class="panel-title">الوصول السريع لكل اللجان</h3>
    ${quick}`;
}
