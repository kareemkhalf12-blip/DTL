import { uploadHrFile } from './data/hr-files.js';
import { labelFileInputs } from './lib/file-input.js';

// HR members send files to their HR supervisors (RLS allows HR members only).
export function renderHrUploadForm() {
  const panel = document.getElementById('hr-upload-panel');
  panel.hidden = false;
  panel.innerHTML = `
    <h3>رفع ملف لـ HR</h3>
    <form id="hr-upload-form" class="admin-form">
      <label>عنوان الملف <input name="title" required></label>
      <label>القسم <input name="department" placeholder="HR"></label>
      <label>نوع الملف <input name="fileType" placeholder="pdf / docx / ..."></label>
      <label>ملف <input name="file" type="file"></label>
      <label>أو رابط خارجي <input name="url" type="url" placeholder="https://..."></label>
      <button class="btn-primary" type="submit">إرسال</button>
    </form>
    <div id="hr-upload-notice" class="notice" hidden></div>`;

  labelFileInputs(panel);

  const form = document.getElementById('hr-upload-form');
  const notice = document.getElementById('hr-upload-notice');
  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const file = data.get('file');
    const url = String(data.get('url') ?? '').trim();
    if ((!file || !file.size) && !url) return show('اختر ملف أو رابط');
    try {
      await uploadHrFile({
        title: String(data.get('title') ?? '').trim(),
        department: String(data.get('department') ?? '').trim(),
        fileType: String(data.get('fileType') ?? '').trim(),
        file,
        url
      });
      form.reset();
      show('تم إرسال الملف', 'success');
    } catch {
      show('حدث خطأ - حاول مرة أخرى');
    }
  });
}
