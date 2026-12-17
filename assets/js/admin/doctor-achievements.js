import { escapeHtml } from '../lib/escape.js';

const STORAGE_KEY = 'DTL_DOCTOR_ACHIEVEMENTS';

export const CAT_CONFIG = {
  research: { label: 'أبحاث ونشر دولي', class: 'tag-research', icon: 'fa-microscope' },
  clinical: { label: 'تميز إكلينيكي وجراحي', class: 'tag-clinical', icon: 'fa-heart-pulse' },
  convoy: { label: 'قيادة قوافل طبية', class: 'tag-convoy', icon: 'fa-truck-medical' },
  honor: { label: 'وسام وجائزة تميز', class: 'tag-honor', icon: 'fa-medal' },
  academic: { label: 'تفوق أكاديمي', class: 'tag-academic', icon: 'fa-graduation-cap' },
  other: { label: 'إنجاز طبي', class: 'tag-other', icon: 'fa-award' }
};

export const DEFAULT_SLOTS_CONFIG = [
  { slotNumber: 1, title: 'أبحاث ونشر دولي', category: 'research', icon: 'fa-microscope', desc: 'مخصصة لتوثيق الأوراق البحثية، النشر في الدوريات العالمية، والابتكارات الطبية السريرية.' },
  { slotNumber: 2, title: 'تميز إكلينيكي وجراحي', category: 'clinical', icon: 'fa-heart-pulse', desc: 'مخصصة للعمليات الجراحية الدقيقة، الحالات المعقدة، والنجاحات العلاجية والطبية البارزة.' },
  { slotNumber: 3, title: 'قيادة قوافل طبية', category: 'convoy', icon: 'fa-truck-medical', desc: 'مخصصة للأطباء قادة القوافل الطبية الإغاثية وخدمة القرى والمناطق الأكثر احتياجاً.' },
  { slotNumber: 4, title: 'أوسمة وجوائز تميز', category: 'honor', icon: 'fa-medal', desc: 'مخصصة لتكريمات أطباء الشهر، دروع التميز، والتكريمات النقابية والجامعية الرفيعة.' },
  { slotNumber: 5, title: 'تفوق أكاديمي وتدريب', category: 'academic', icon: 'fa-graduation-cap', desc: 'مخصصة لدرجات الماجستير والزمالة، ورش العمل التدريبية، وبناء الكوادر الشابة.' },
  { slotNumber: 6, title: 'مبادرات صحية ومجتمعية', category: 'other', icon: 'fa-hand-holding-medical', desc: 'مخصصة للمبادرات التوعوية الصحية، الحملات الوقائية، وبصمات الأثر المستدام.' }
];

function loadAchievements() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAchievements(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function normalizeArabic(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u0652]/g, '')
    .trim();
}

export function mountDoctorAchievements(container) {
  if (!container) return;

  container.innerHTML = `
    <div class="ach-admin-section">
      <div class="section-header" style="margin-top: 36px;">
        <span class="section-tag"><i class="fa-solid fa-award"></i> وسام الفخر والتميز الطبي</span>
        <h3 class="panel-title" style="margin: 6px 0;">إنجازات أطباء</h3>
        <p class="muted">لوحة شرف وخانات موثقة لإنجازات وبطولات الكوادر الطبية — يمكن للسوبر أدمن ملؤها وتعديلها مباشرة</p>
      </div>

      <div class="ach-toolbar">
        <label class="search-box" style="margin-bottom:0; flex:1;">
          <input type="search" id="achSearchInput" placeholder="ابحث باسم الطبيب أو عنوان الإنجاز...">
        </label>
        <button type="button" class="btn-primary" id="achAddBtn">
          <i class="fa-solid fa-plus"></i> إضافة إنجاز جديد
        </button>
      </div>

      <div class="activities-filter" id="achFilterBar">
        <button type="button" class="filter-btn active" data-ach-filter="all">الكل</button>
        <button type="button" class="filter-btn" data-ach-filter="research">أبحاث ونشر دولي</button>
        <button type="button" class="filter-btn" data-ach-filter="clinical">تميز إكلينيكي وجراحي</button>
        <button type="button" class="filter-btn" data-ach-filter="convoy">قيادة قوافل طبية</button>
        <button type="button" class="filter-btn" data-ach-filter="honor">جوائز وأوسمة</button>
        <button type="button" class="filter-btn" data-ach-filter="academic">تفوق أكاديمي</button>
      </div>

      <div class="doctor-achievements-grid" id="doctorAchievementsContainer"></div>
    </div>

    <dialog id="ach-dialog" class="admin-dialog">
      <h3 id="ach-dialog-title">توثيق إنجاز طبي</h3>
      <form id="ach-form" class="admin-form">
        <input type="hidden" name="slotNumber">
        <input type="hidden" name="id">
        <label>اسم الطبيب <input name="doctorName" required placeholder="د. ..."></label>
        <label>التخصص <input name="speciality" placeholder="مثال: طب وجراحة العيون"></label>
        <label>اللجنة / القسم <input name="department" placeholder="مثال: لجنة القوافل"></label>
        <label>التصنيف
          <select name="category">
            <option value="research">أبحاث ونشر دولي</option>
            <option value="clinical">تميز إكلينيكي وجراحي</option>
            <option value="convoy">قيادة قوافل طبية</option>
            <option value="honor">وسام وجائزة تميز</option>
            <option value="academic">تفوق أكاديمي</option>
            <option value="other">إنجاز طبي</option>
          </select>
        </label>
        <label>عنوان الإنجاز <input name="title" required></label>
        <label>تفاصيل الإنجاز <textarea name="description" rows="3" required></textarea></label>
        <label>التاريخ <input name="date" placeholder="مثال: ديسمبر 2026"></label>
        <label>الوسام / اللقب <input name="badge" placeholder="مثال: طبيب الشهر"></label>
        <label>الأثر / الرقم الموثق <input name="metric" placeholder="مثال: +350 حالة"></label>
        <div class="row-actions">
          <button class="btn-primary" type="submit">حفظ الإنجاز</button>
          <button class="btn-small btn-reject" type="button" id="ach-dialog-close">إغلاق</button>
        </div>
      </form>
    </dialog>
  `;

  const grid = container.querySelector('#doctorAchievementsContainer');
  const searchInput = container.querySelector('#achSearchInput');
  const filterBar = container.querySelector('#achFilterBar');
  const dialog = container.querySelector('#ach-dialog');
  const form = container.querySelector('#ach-form');
  const dialogTitle = container.querySelector('#ach-dialog-title');

  let currentFilter = 'all';
  let currentQuery = '';

  function renderGrid() {
    const achievements = loadAchievements();
    const query = normalizeArabic(currentQuery);
    const totalSlots = Math.max(6, achievements.length);
    let html = '';

    for (let slotNum = 1; slotNum <= totalSlots; slotNum++) {
      const ach = achievements.find((a) => Number(a.slotNumber) === slotNum) || null;
      const slotConfig = DEFAULT_SLOTS_CONFIG.find((s) => s.slotNumber === slotNum) || {
        slotNumber: slotNum,
        title: `خانة إنجاز طبي (${slotNum})`,
        category: 'other',
        icon: 'fa-award',
        desc: 'خانة مخصصة لتوثيق إنجاز طبي جديد.'
      };

      if (ach) {
        if (currentFilter !== 'all' && ach.category !== currentFilter) continue;
        if (query) {
          const haystack = normalizeArabic([
            ach.doctorName, ach.title, ach.description,
            ach.speciality, ach.department, ach.badge, ach.metric
          ].join(' '));
          if (!haystack.includes(query)) continue;
        }
        const cat = CAT_CONFIG[ach.category] || CAT_CONFIG.other;
        const avatarLetter = ach.doctorName ? ach.doctorName.replace(/د\.?\s*/, '').charAt(0) : 'D';
        html += `
          <div class="doctor-ach-card" data-slot="${slotNum}" data-id="${escapeHtml(ach.id)}">
            <div>
              <div class="ach-card-top">
                <span class="ach-category-tag ${cat.class}">
                  <i class="fa-solid ${cat.icon}"></i> ${escapeHtml(cat.label)} (خانة #${slotNum})
                </span>
                <span class="muted" style="font-size:12px;">
                  <i class="fa-regular fa-calendar"></i> ${escapeHtml(ach.date || '—')}
                </span>
              </div>
              <div class="ach-doctor-info">
                <div class="ach-doctor-avatar"><span>${escapeHtml(avatarLetter)}</span></div>
                <div class="ach-doctor-details">
                  <h4>${escapeHtml(ach.doctorName)}</h4>
                  <span>${escapeHtml(ach.speciality || '')} ${ach.department ? `(${escapeHtml(ach.department)})` : ''}</span>
                </div>
              </div>
              <h4 class="ach-title">${escapeHtml(ach.title)}</h4>
              <p class="ach-desc">${escapeHtml(ach.description)}</p>
              <div class="ach-badges-row">
                ${ach.badge ? `<span class="ach-badge-pill ach-badge-gold"><i class="fa-solid fa-crown"></i> ${escapeHtml(ach.badge)}</span>` : ''}
                ${ach.metric ? `<span class="ach-badge-pill ach-badge-metric"><i class="fa-solid fa-chart-line"></i> ${escapeHtml(ach.metric)}</span>` : ''}
              </div>
            </div>
            <div class="ach-card-footer">
              <button type="button" class="btn-small btn-edit" data-ach-action="edit" data-id="${escapeHtml(ach.id)}">
                <i class="fa-solid fa-pen-to-square"></i> تعديل
              </button>
              <button type="button" class="btn-small btn-delete" data-ach-action="delete" data-id="${escapeHtml(ach.id)}">
                <i class="fa-solid fa-trash"></i> تفريغ
              </button>
            </div>
          </div>`;
      } else if (!query && (currentFilter === 'all' || currentFilter === slotConfig.category)) {
        html += `
          <div class="empty-slot-card" data-slot="${slotNum}">
            <span class="empty-slot-badge">
              <i class="fa-solid ${slotConfig.icon}"></i> ${escapeHtml(slotConfig.title)} — خانة #${slotNum}
            </span>
            <div class="empty-slot-icon"><i class="fa-solid ${slotConfig.icon}"></i></div>
            <h4 class="empty-slot-title">${escapeHtml(slotConfig.title)}</h4>
            <p class="empty-slot-desc">${escapeHtml(slotConfig.desc)}</p>
            <button type="button" class="btn-primary empty-slot-btn" data-ach-action="fill" data-slot="${slotNum}">
              <i class="fa-solid fa-plus-circle"></i> ملء وتوثيق هذه الخانة
            </button>
          </div>`;
      }
    }

    grid.innerHTML = html || '<div class="card">لا توجد نتائج مطابقة</div>';
  }

  function openDialog({ slotNumber, achievement = null }) {
    form.reset();
    form.slotNumber.value = slotNumber;
    form.id.value = achievement?.id ?? '';
    if (achievement) {
      dialogTitle.textContent = `تعديل إنجاز خانة #${slotNumber}`;
      form.doctorName.value = achievement.doctorName ?? '';
      form.speciality.value = achievement.speciality ?? '';
      form.department.value = achievement.department ?? '';
      form.category.value = achievement.category ?? 'research';
      form.title.value = achievement.title ?? '';
      form.description.value = achievement.description ?? '';
      form.date.value = achievement.date ?? '';
      form.badge.value = achievement.badge ?? '';
      form.metric.value = achievement.metric ?? '';
    } else {
      const slotCfg = DEFAULT_SLOTS_CONFIG.find((s) => s.slotNumber === slotNumber);
      dialogTitle.textContent = `ملء خانة #${slotNumber}`;
      if (slotCfg) form.category.value = slotCfg.category;
    }
    if (!dialog.open) dialog.showModal();
  }

  container.querySelector('#achAddBtn').addEventListener('click', () => {
    const achievements = loadAchievements();
    const used = new Set(achievements.map((a) => Number(a.slotNumber)));
    let nextSlot = 1;
    while (used.has(nextSlot)) nextSlot++;
    openDialog({ slotNumber: nextSlot });
  });

  searchInput.addEventListener('input', () => {
    currentQuery = searchInput.value;
    renderGrid();
  });

  filterBar.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-ach-filter]');
    if (!btn) return;
    currentFilter = btn.dataset.achFilter;
    for (const b of filterBar.querySelectorAll('.filter-btn')) {
      b.classList.toggle('active', b === btn);
    }
    renderGrid();
  });

  grid.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-ach-action]');
    if (!btn) return;
    const action = btn.dataset.achAction;
    const achievements = loadAchievements();
    if (action === 'fill') {
      openDialog({ slotNumber: Number(btn.dataset.slot) });
    } else if (action === 'edit') {
      const item = achievements.find((a) => a.id === btn.dataset.id);
      if (item) openDialog({ slotNumber: Number(item.slotNumber), achievement: item });
    } else if (action === 'delete') {
      if (!window.confirm('تفريغ هذه الخانة؟')) return;
      saveAchievements(achievements.filter((a) => a.id !== btn.dataset.id));
      renderGrid();
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const id = String(data.get('id') || '') || `ach-${Date.now()}`;
    const slotNumber = Number(data.get('slotNumber')) || 1;
    const entry = {
      id,
      slotNumber,
      doctorName: String(data.get('doctorName') ?? '').trim(),
      speciality: String(data.get('speciality') ?? '').trim(),
      department: String(data.get('department') ?? '').trim(),
      category: String(data.get('category') ?? 'other'),
      title: String(data.get('title') ?? '').trim(),
      description: String(data.get('description') ?? '').trim(),
      date: String(data.get('date') ?? '').trim(),
      badge: String(data.get('badge') ?? '').trim(),
      metric: String(data.get('metric') ?? '').trim()
    };
    const list = loadAchievements().filter((a) => a.id !== id && Number(a.slotNumber) !== slotNumber);
    list.push(entry);
    saveAchievements(list);
    dialog.close();
    renderGrid();
  });

  container.querySelector('#ach-dialog-close').addEventListener('click', () => dialog.close());

  renderGrid();
}
