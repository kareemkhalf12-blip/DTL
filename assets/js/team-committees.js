import { supabase, isConfigured } from './supabase-client.js';
import { renderCommitteeCard } from './lib/render.js';
import { escapeHtml } from './lib/escape.js';

const container = document.getElementById('branches');

async function load() {
  if (!isConfigured()) {
    container.innerHTML = '<div class="card">تعذر تحميل اللجان - المنصة غير متصلة بقاعدة البيانات بعد</div>';
    return;
  }
  try {
    const [branchesResult, committeesResult] = await Promise.all([
      supabase.from('branches').select('id, name, slug').order('slug', { ascending: false }),
      supabase.from('committees').select('id, branch_id, code, kind')
    ]);
    if (branchesResult.error) throw branchesResult.error;
    if (committeesResult.error) throw committeesResult.error;

    container.innerHTML = branchesResult.data.map((branch) => {
      const list = committeesResult.data.filter((c) => c.branch_id === branch.id);
      const regular = list.filter((c) => c.kind === 'committee');
      const pharmacy = list.filter((c) => c.kind === 'pharmacy');
      const card = (c) => renderCommitteeCard({ branchSlug: branch.slug, code: c.code, kind: c.kind });
      return `<div class="panel branch-block">
        <h3>${escapeHtml(branch.name)}${branch.slug === 'komhamada' ? ' <small>الفرع الرئيسي</small>' : ''}</h3>
        <div class="committee-grid">${regular.map(card).join('')}</div>
        ${pharmacy.length ? `<div class="pharmacy-separate"><div class="committee-grid">${pharmacy.map(card).join('')}</div></div>` : ''}
      </div>`;
    }).join('');
  } catch {
    container.innerHTML = '<div class="card">تعذر تحميل اللجان</div>';
  }
}

load();
