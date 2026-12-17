import { supabase } from '../supabase-client.js';
import { renderCommitteeCard } from '../lib/render.js';
import { escapeHtml } from '../lib/escape.js';

// Both branches with their 7 committees + فريق الصيدلة, as links to committee.html.
export async function renderBranchGrid(container) {
  const [branchesResult, committeesResult] = await Promise.all([
    supabase.from('branches').select('id, name, slug, is_main').order('is_main', { ascending: false }),
    supabase.from('committees').select('id, branch_id, code, kind')
  ]);
  if (branchesResult.error) throw branchesResult.error;
  if (committeesResult.error) throw committeesResult.error;
  container.innerHTML = branchesResult.data.map((branch) => `
    <div class="panel branch-block">
      <h3>${escapeHtml(branch.name)}</h3>
      <div class="committee-grid">
        ${committeesResult.data.filter((c) => c.branch_id === branch.id)
          .map((c) => renderCommitteeCard({ branchSlug: branch.slug, code: c.code, kind: c.kind })).join('')}
      </div>
    </div>`).join('');
}
