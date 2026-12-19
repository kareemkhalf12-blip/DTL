import {
  listOffers, saveOffer, deleteOffer, listDiscountMembers, saveDiscountMember,
  deleteDiscountMember, uploadDiscountImage
} from './data/discounts.js';
import { discountImageUrl } from './data/discounts.js';
import { escapeHtml } from './lib/escape.js';
import { isFrSupervisor } from './lib/permissions.js';

const STATUS = { active: 'مفعّل', inactive: 'موقوف' };

// Shared by the FR supervisor dashboard (full control) and the Super Admin
// gateway (read-only - the database also refuses writes from anyone but FR).
export async function renderDiscountsAdmin(containerId, profile) {
  const panel = document.getElementById(containerId);
  if (!panel) return;
  const canEdit = isFrSupervisor(profile);

  panel.innerHTML = `
    <h3 class="panel-title">الخصومات والرعاة</h3>
    ${canEdit ? '' : '<p class="muted">عرض فقط - التعديل متاح لمشرف لجنة FR.</p>'}
    <div id="discounts-notice" class="notice" hidden></div>

    ${canEdit ? `
    <form id="offer-form" class="admin-form">
      <input type="hidden" name="id">
      <h4 id="offer-form-title">إضافة خصم/راعي</h4>
      <label>الاسم <input name="provider" required maxlength="120"></label>
      <label>الوصف/العرض <textarea name="offer" rows="2" required></textarea></label>
      <label>النسبة <input name="discountPercent" placeholder="مثال: 20%"></label>
      <label>الصورة <input name="image" type="file" accept="image/*"></label>
      <label>الحالة
        <select name="status"><option value="active">مفعّل</option><option value="inactive">موقوف</option></select>
      </label>
      <label>الترتيب <input name="sortOrder" type="number" value="0"></label>
      <label class="check-line"><input name="showOnHome" type="checkbox"> إظهار في الصفحة الرئيسية (Sponsors)</label>
      <div class="row-actions">
        <button class="btn-primary" type="submit">حفظ</button>
        <button class="btn-small" type="button" id="offer-cancel" hidden>إلغاء</button>
      </div>
    </form>` : ''}

    <h4 class="panel-title">قائمة الخصومات / الرعاة</h4>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الصورة</th><th>الاسم</th><th>العرض</th><th>النسبة</th><th>الرئيسية</th><th>الحالة</th><th>الترتيب</th><th></th></tr></thead>
        <tbody id="offer-rows"></tbody>
      </table>
    </div>

    <h4 class="panel-title">خصومات الأعضاء</h4>
    ${canEdit ? `
    <form id="member-form" class="admin-form">
      <input type="hidden" name="id">
      <h4 id="member-form-title">إضافة خصم عضو</h4>
      <label>الاسم <input name="fullName" required maxlength="120"></label>
      <label>الوظيفة/الصفة <input name="position"></label>
      <label>الخصم <input name="discount" placeholder="مثال: 15%"></label>
      <label>الوصف <textarea name="description" rows="2"></textarea></label>
      <label>الصورة <input name="image" type="file" accept="image/*"></label>
      <label>الحالة
        <select name="status"><option value="active">مفعّل</option><option value="inactive">موقوف</option></select>
      </label>
      <label>الترتيب <input name="sortOrder" type="number" value="0"></label>
      <label class="check-line"><input name="showOnHome" type="checkbox"> إظهار في الصفحة الرئيسية</label>
      <div class="row-actions">
        <button class="btn-primary" type="submit">حفظ</button>
        <button class="btn-small" type="button" id="member-cancel" hidden>إلغاء</button>
      </div>
    </form>` : ''}
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>الصورة</th><th>الاسم</th><th>الوظيفة</th><th>الخصم</th><th>الرئيسية</th><th>الحالة</th><th></th></tr></thead>
        <tbody id="member-rows"></tbody>
      </table>
    </div>`;

  const notice = document.getElementById('discounts-notice');
  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  let offers = [];
  let members = [];

  const thumb = (url, alt) => {
    const src = discountImageUrl(url);
    return src
      ? `<img class="discount-thumb" src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy">`
      : '<span class="discount-thumb discount-thumb-empty"><i class="fa-solid fa-image"></i></span>';
  };

  const renderOffers = () => {
    document.getElementById('offer-rows').innerHTML = offers.map((o) => `
      <tr>
        <td>${thumb(o.image_url, o.provider)}</td>
        <td>${escapeHtml(o.provider)}</td>
        <td>${escapeHtml(o.offer)}</td>
        <td>${escapeHtml(o.discount_percent ?? '—')}</td>
        <td>${o.show_on_home ? '✔' : '—'}</td>
        <td>${STATUS[o.status] ?? o.status}</td>
        <td>${o.sort_order}</td>
        <td>${canEdit ? `
          <button class="btn-small btn-edit offer-edit" type="button" data-id="${escapeHtml(o.id)}">تعديل</button>
          <button class="btn-small btn-delete offer-delete" type="button" data-id="${escapeHtml(o.id)}">حذف</button>` : ''}
        </td>
      </tr>`).join('') || '<tr><td colspan="8">لا توجد خصومات</td></tr>';
  };

  const renderMembers = () => {
    document.getElementById('member-rows').innerHTML = members.map((m) => `
      <tr>
        <td>${thumb(m.image_url, m.full_name)}</td>
        <td>${escapeHtml(m.full_name)}</td>
        <td>${escapeHtml(m.position ?? '—')}</td>
        <td>${escapeHtml(m.discount ?? '—')}</td>
        <td>${m.show_on_home ? '✔' : '—'}</td>
        <td>${STATUS[m.status] ?? m.status}</td>
        <td>${canEdit ? `
          <button class="btn-small btn-edit member-edit" type="button" data-id="${escapeHtml(m.id)}">تعديل</button>
          <button class="btn-small btn-delete member-delete" type="button" data-id="${escapeHtml(m.id)}">حذف</button>` : ''}
        </td>
      </tr>`).join('') || '<tr><td colspan="7">لا توجد خصومات أعضاء</td></tr>';
  };

  async function load() {
    try {
      [offers, members] = await Promise.all([listOffers(), listDiscountMembers()]);
      renderOffers();
      renderMembers();
    } catch {
      show('تعذر تحميل الخصومات');
    }
  }

  // ----- offer form -----
  const offerForm = document.getElementById('offer-form');
  const resetOffer = () => {
    if (!offerForm) return;
    offerForm.reset();
    offerForm.id.value = '';
    document.getElementById('offer-form-title').textContent = 'إضافة خصم/راعي';
    document.getElementById('offer-cancel').hidden = true;
  };
  offerForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(offerForm);
    const file = data.get('image');
    try {
      let imageUrl = offers.find((o) => o.id === data.get('id'))?.image_url ?? null;
      if (file?.size) imageUrl = await uploadDiscountImage(file);
      await saveOffer(String(data.get('id') ?? ''), {
        provider: String(data.get('provider') ?? '').trim(),
        offer: String(data.get('offer') ?? '').trim(),
        discountPercent: String(data.get('discountPercent') ?? '').trim(),
        imageUrl,
        status: String(data.get('status') ?? 'active'),
        showOnHome: data.get('showOnHome') === 'on',
        sortOrder: data.get('sortOrder')
      });
      resetOffer();
      show('تم الحفظ', 'success');
      await load();
    } catch {
      show('تعذر الحفظ - تأكد من صلاحياتك');
    }
  });
  document.getElementById('offer-cancel')?.addEventListener('click', resetOffer);

  // ----- member form -----
  const memberForm = document.getElementById('member-form');
  const resetMember = () => {
    if (!memberForm) return;
    memberForm.reset();
    memberForm.id.value = '';
    document.getElementById('member-form-title').textContent = 'إضافة خصم عضو';
    document.getElementById('member-cancel').hidden = true;
  };
  memberForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(memberForm);
    const file = data.get('image');
    try {
      let imageUrl = members.find((m) => m.id === data.get('id'))?.image_url ?? null;
      if (file?.size) imageUrl = await uploadDiscountImage(file);
      await saveDiscountMember(String(data.get('id') ?? ''), {
        fullName: String(data.get('fullName') ?? '').trim(),
        position: String(data.get('position') ?? '').trim(),
        discount: String(data.get('discount') ?? '').trim(),
        description: String(data.get('description') ?? '').trim(),
        imageUrl,
        status: String(data.get('status') ?? 'active'),
        showOnHome: data.get('showOnHome') === 'on',
        sortOrder: data.get('sortOrder')
      });
      resetMember();
      show('تم الحفظ', 'success');
      await load();
    } catch {
      show('تعذر الحفظ - تأكد من صلاحياتك');
    }
  });
  document.getElementById('member-cancel')?.addEventListener('click', resetMember);

  // ----- table actions -----
  panel.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    const id = button.dataset.id;
    if (button.classList.contains('offer-edit')) {
      const o = offers.find((x) => x.id === id);
      if (!o || !offerForm) return;
      offerForm.id.value = o.id;
      offerForm.provider.value = o.provider;
      offerForm.offer.value = o.offer;
      offerForm.discountPercent.value = o.discount_percent ?? '';
      offerForm.status.value = o.status;
      offerForm.sortOrder.value = o.sort_order;
      offerForm.showOnHome.checked = o.show_on_home;
      document.getElementById('offer-form-title').textContent = 'تعديل الخصم/الراعي';
      document.getElementById('offer-cancel').hidden = false;
      offerForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (button.classList.contains('member-edit')) {
      const m = members.find((x) => x.id === id);
      if (!m || !memberForm) return;
      memberForm.id.value = m.id;
      memberForm.fullName.value = m.full_name;
      memberForm.position.value = m.position ?? '';
      memberForm.discount.value = m.discount ?? '';
      memberForm.description.value = m.description ?? '';
      memberForm.status.value = m.status;
      memberForm.sortOrder.value = m.sort_order;
      memberForm.showOnHome.checked = m.show_on_home;
      document.getElementById('member-form-title').textContent = 'تعديل خصم العضو';
      document.getElementById('member-cancel').hidden = false;
      memberForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (button.classList.contains('offer-delete') || button.classList.contains('member-delete')) {
      if (!window.confirm('حذف العنصر نهائيًا؟')) return;
      button.disabled = true;
      try {
        if (button.classList.contains('offer-delete')) await deleteOffer(id);
        else await deleteDiscountMember(id);
        await load();
      } catch {
        show('تعذر الحذف - تأكد من صلاحياتك');
        button.disabled = false;
      }
    }
  });

  await load();
}
