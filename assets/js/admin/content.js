import { getImpactStats, updateImpactStats } from '../data/impact.js';
import { getAboutSettings, updateAboutSettings } from '../data/about.js';
import { escapeHtml } from '../lib/escape.js';

export async function renderContentAdmin(containerId) {
  const panel = document.getElementById(containerId);
  panel.innerHTML = `
    <h3 class="panel-title">إدارة محتوى الصفحة الرئيسية</h3>
    <div id="content-admin-notice" class="notice" hidden></div>

    <form id="about-settings-form" class="admin-form">
      <h4>قسم "من نحن"</h4>
      <label>العنوان الرئيسي <input name="title" required></label>
      <label>العنوان الفرعي <input name="subtitle" required></label>
      <label>النص التعريفي <textarea name="content" rows="5" required></textarea></label>
      <button class="btn-primary" type="submit">حفظ تعديلات "من نحن"</button>
    </form>

    <form id="impact-stats-form" class="admin-form" style="margin-top: 32px;">
      <h4>إحصائيات الأثر والأرقام</h4>
      <label>عدد المستفيدين <input name="beneficiaries" placeholder="مثال: 15,000+" required></label>
      <label>عدد الأطباء والمتطوعين <input name="volunteers" placeholder="مثال: 500+" required></label>
      <label>عدد القوافل والحملات <input name="activities" placeholder="مثال: 40+" required></label>
      <label>عدد الفروع <input name="branches" placeholder="مثال: 2" required></label>
      <button class="btn-primary" type="submit">حفظ الإحصائيات والأرقام</button>
    </form>`;

  const aboutForm = document.getElementById('about-settings-form');
  const impactForm = document.getElementById('impact-stats-form');
  const notice = document.getElementById('content-admin-notice');

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  try {
    const [about, stats] = await Promise.all([getAboutSettings(), getImpactStats()]);
    if (about) {
      aboutForm.title.value = about.title ?? '';
      aboutForm.subtitle.value = about.subtitle ?? '';
      aboutForm.content.value = about.content ?? '';
    }
    if (stats) {
      impactForm.beneficiaries.value = stats.beneficiaries ?? '';
      impactForm.volunteers.value = stats.volunteers ?? '';
      impactForm.activities.value = stats.activities ?? '';
      impactForm.branches.value = stats.branches ?? '';
    }
  } catch {
    show('تعذر تحميل البيانات الحالية');
  }

  aboutForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(aboutForm);
    try {
      await updateAboutSettings({
        title: String(data.get('title') ?? '').trim(),
        subtitle: String(data.get('subtitle') ?? '').trim(),
        content: String(data.get('content') ?? '').trim()
      });
      show('تم حفظ تعديلات "من نحن" بنجاح!', 'success');
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك (Super Admin)');
    }
  });

  impactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(impactForm);
    try {
      await updateImpactStats({
        beneficiaries: String(data.get('beneficiaries') ?? '').trim(),
        volunteers: String(data.get('volunteers') ?? '').trim(),
        activities: String(data.get('activities') ?? '').trim(),
        branches: String(data.get('branches') ?? '').trim()
      });
      show('تم حفظ الإحصائيات والأرقام بنجاح!', 'success');
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك (Super Admin)');
    }
  });
}
