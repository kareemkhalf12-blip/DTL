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
      supabase.from('branches').select('id, name, slug, is_main').order('is_main', { ascending: false }),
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
        <div class="branch-block-head">
          <h3><i class="fa-solid ${branch.is_main ? 'fa-hospital' : 'fa-stethoscope'}"></i> ${escapeHtml(branch.name)}${branch.is_main ? ' <small>الفرع الرئيسي</small>' : ''}</h3>
          <span class="badge">${list.length} لجان</span>
        </div>
        <div class="committee-grid">${regular.map(card).join('')}</div>
        ${pharmacy.length ? `<div class="pharmacy-separate"><h4 class="pharmacy-heading"><i class="fa-solid fa-prescription-bottle-medical"></i> فريق الصيدلة</h4><div class="committee-grid">${pharmacy.map(card).join('')}</div></div>` : ''}
      </div>`;
    }).join('');
  } catch {
    container.innerHTML = '<div class="card">تعذر تحميل اللجان</div>';
  }
}

load();
