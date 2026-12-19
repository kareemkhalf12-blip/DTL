import { supabase } from './supabase-client.js';
import { escapeHtml } from './lib/escape.js';
import { committeeLabel } from './lib/labels.js';

// Quick Access (الوصول السريع): open a committee area read-only.
// The DB refuses every write while the session is open; this panel also
// disables the controls inside the frame when the browser allows it.

function targetPage(code, area) {
  if (code === 'HR') return area === 'supervisor' ? 'hr.html' : 'hr-member.html';
  return 'dashboard.html';
}

export async function renderQuickAccess(containerId) {
  const panel = document.getElementById(containerId);
  panel.innerHTML = `
    <h3 class="panel-title">الوصول السريع</h3>
    <p class="muted">افتح أي لجنة في أي فرع للعرض فقط - مش هتقدر تعدّل حاجة من هنا.</p>
    <form id="qa-form" class="admin-form">
      <label>الفرع <select id="qa-branch" required></select></label>
      <label>اللجنة <select id="qa-committee" required></select></label>
      <label>المنطقة
        <select id="qa-area">
          <option value="supervisor">واجهة المشرف</option>
          <option value="member">واجهة العضو</option>
        </select>
      </label>
      <label>الحساب المعروض <select id="qa-profile" required></select></label>
      <button class="btn-primary" type="submit">فتح العرض</button>
    </form>
    <div id="qa-notice" class="notice" hidden></div>
    <div id="qa-stage" hidden>
      <div class="qa-banner">
        <span id="qa-banner-text"></span>
        <span class="row-actions">
          <button type="button" id="qa-reload" class="btn-small"><i class="fa-solid fa-rotate-right"></i> تحديث</button>
          <button type="button" id="qa-exit" class="btn-small btn-delete"><i class="fa-solid fa-arrow-right-from-bracket"></i> خروج</button>
        </span>
      </div>
      <iframe id="qa-frame" class="qa-frame" title="الوصول السريع"></iframe>
    </div>`;

  const notice = document.getElementById('qa-notice');
  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  const branchSelect = document.getElementById('qa-branch');
  const committeeSelect = document.getElementById('qa-committee');
  const areaSelect = document.getElementById('qa-area');
  const profileSelect = document.getElementById('qa-profile');
  const form = document.getElementById('qa-form');
  const stage = document.getElementById('qa-stage');
  const frame = document.getElementById('qa-frame');

  let branches = [];
  let committees = [];

  try {
    const [b, c] = await Promise.all([
      supabase.from('branches').select('id, name, slug').order('is_main', { ascending: false }),
      supabase.from('committees').select('id, branch_id, code, kind').order('code')
    ]);
    if (b.error) throw b.error;
    if (c.error) throw c.error;
    branches = b.data;
    committees = c.data;
  } catch {
    show('تعذر تحميل الفروع واللجان');
    return;
  }

  branchSelect.innerHTML = branches.map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`).join('');

  const fillCommittees = () => {
    committeeSelect.innerHTML = committees
      .filter((c) => c.branch_id === branchSelect.value)
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(committeeLabel(c.code))}</option>`).join('');
    fillProfiles();
  };

  async function fillProfiles() {
    profileSelect.innerHTML = '<option value="">جارٍ التحميل...</option>';
    const branch = branches.find((b) => b.id === branchSelect.value);
    const committee = committees.find((c) => c.id === committeeSelect.value);
    if (!branch || !committee) return;
    const { data, error } = await supabase.rpc('committee_directory', {
      p_branch_slug: branch.slug, p_committee_code: committee.code
    });
    if (error) {
      profileSelect.innerHTML = '<option value="">تعذر تحميل الحسابات</option>';
      return;
    }
    const wanted = areaSelect.value === 'supervisor' ? 'supervisor' : 'member';
    const rows = (data ?? []).filter((p) => p.role === wanted);
    profileSelect.innerHTML = rows.length
      ? rows.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.full_name)}</option>`).join('')
      : `<option value="">لا يوجد ${wanted === 'supervisor' ? 'مشرف' : 'عضو'} في هذه اللجنة</option>`;
  }

  branchSelect.addEventListener('change', fillCommittees);
  committeeSelect.addEventListener('change', fillProfiles);
  areaSelect.addEventListener('change', fillProfiles);
  fillCommittees();

  // Same-origin frame: lock every action control and stop links/logout from
  // leaving the view (the DB guard is the real rule).
  const lockedDocs = new WeakSet();
  frame.addEventListener('load', () => {
    let doc;
    try { doc = frame.contentDocument; } catch { return; }
    if (!doc || lockedDocs.has(doc)) return;
    lockedDocs.add(doc);
    const lock = () => {
      doc.querySelectorAll('form button[type="submit"], .btn-primary, .btn-small, .btn-approve, .btn-delete, .btn-edit, input[type="file"], textarea, input:not([type="search"]), select, .nav-button, #logout-btn, #sidebar-logout')
        .forEach((el) => { el.disabled = true; el.title = 'عرض للقراءة فقط'; });
    };
    doc.addEventListener('click', (event) => {
      if (event.target.closest('a')) event.preventDefault();
    }, true);
    lock();
    new MutationObserver(lock).observe(doc.body, { childList: true, subtree: true });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const branch = branches.find((b) => b.id === branchSelect.value);
    const committee = committees.find((c) => c.id === committeeSelect.value);
    if (!branch || !committee || !profileSelect.value) {
      show('اختار لجنة فيها حساب معروض');
      return;
    }
    try {
      const { error } = await supabase.rpc('start_quick_access', {
        p_branch: branch.id,
        p_committee: committee.id,
        p_area: areaSelect.value,
        p_member: profileSelect.value
      });
      if (error) throw error;
      const name = profileSelect.options[profileSelect.selectedIndex].text;
      document.getElementById('qa-banner-text').textContent =
        `عرض للقراءة فقط: ${branch.name} / ${committeeLabel(committee.code)} / ${areaSelect.value === 'supervisor' ? 'مشرف' : 'عضو'} - ${name}`;
      form.hidden = true;
      stage.hidden = false;
      frame.src = `${targetPage(committee.code, areaSelect.value)}?view=${encodeURIComponent(profileSelect.value)}`;
      notice.hidden = true;
    } catch {
      show('تعذر فتح الوصول السريع');
    }
  });

  document.getElementById('qa-reload').addEventListener('click', () => {
    if (frame.src && frame.src !== 'about:blank') frame.src = frame.src;
  });

  document.getElementById('qa-exit').addEventListener('click', async () => {
    await supabase.rpc('end_quick_access').catch(() => {});
    stage.hidden = true;
    form.hidden = false;
    frame.src = 'about:blank';
  });

  // Best effort: do not stay read-only after leaving the page.
  window.addEventListener('pagehide', () => {
    if (!stage.hidden) supabase.rpc('end_quick_access');
  });
}
