import {
  listProjects, createProject, updateProject, deleteProject,
  addProjectMedia, removeProjectMedia,
  addProjectMember, updateProjectMemberRole, removeProjectMember
} from '../data/projects.js';
import { listAllProfilesWithTitles } from '../data/profiles.js';
import { uploadMedia } from '../data/storage.js';
import { renderProjectCard } from '../lib/render.js';
import { escapeHtml } from '../lib/escape.js';
import { subscribeToTable } from '../lib/realtime.js';
import { labelFileInputs } from '../lib/file-input.js';
import { mountDoctorAchievements } from './doctor-achievements.js';

export async function renderProjects() {
  const panel = document.getElementById('tab-projects');
  panel.innerHTML = `
    <h3 class="panel-title">بروجيكتات الفريق</h3>
    <form id="project-form" class="admin-form">
      <label>العنوان <input name="title" required></label>
      <label>الوصف <textarea name="description" rows="3"></textarea></label>
      <button class="btn-primary" type="submit">إضافة</button>
    </form>
    <div id="projects-notice" class="notice" hidden></div>
    <div id="project-list" class="dashboard-grid"></div>
    <div id="doctor-achievements-admin"></div>

    <dialog id="members-dialog" class="admin-dialog">
      <h3>أعضاء المشروع</h3>
      <div id="dialog-members"></div>
      <form id="add-member-form" class="admin-form">
        <label>العضو <select name="profileId" id="dialog-profile-select"></select></label>
        <label>الدور في المشروع <input name="roleTitle"></label>
        <button class="btn-primary" type="submit">إضافة عضو</button>
      </form>
      <div id="dialog-notice" class="notice" hidden></div>
      <button id="close-dialog" class="btn-small btn-reject" type="button">إغلاق</button>
    </dialog>`;

  const form = document.getElementById('project-form');
  const list = document.getElementById('project-list');
  const notice = document.getElementById('projects-notice');
  const dialog = document.getElementById('members-dialog');
  const dialogMembers = document.getElementById('dialog-members');
  const dialogNotice = document.getElementById('dialog-notice');
  let projects = [];
  let profiles = [];
  let editingId = null;
  let dialogProjectId = null;

  const show = (message, kind = 'error') => {
    notice.hidden = false;
    notice.className = `notice notice-${kind}`;
    notice.textContent = message;
  };

  const showDialog = (message, kind = 'error') => {
    dialogNotice.hidden = false;
    dialogNotice.className = `notice notice-${kind}`;
    dialogNotice.textContent = message;
  };

  function renderList() {
    list.innerHTML = projects.map((p) => `
      <div class="panel project-admin" data-id="${escapeHtml(p.id)}">
        ${renderProjectCard(p)}
        <div class="row-actions">
          <button type="button" class="btn-small btn-edit" data-action="edit">تعديل</button>
          <button type="button" class="btn-small btn-approve" data-action="media">وسائط</button>
          <button type="button" class="btn-small btn-edit" data-action="members">الأعضاء</button>
          <button type="button" class="btn-small btn-delete" data-action="delete">حذف</button>
        </div>
        <div class="media-box" hidden>
          <div class="media-list">
            ${(p.project_media ?? []).map((m) => `
              <div class="media-item">
                <span class="badge">${m.kind === 'video' ? 'فيديو' : 'صورة'}</span>
                <a href="${escapeHtml(m.url)}" target="_blank" rel="noopener">${escapeHtml(m.url)}</a>
                <button type="button" class="btn-small btn-delete media-remove" data-id="${escapeHtml(m.id)}">حذف</button>
              </div>`).join('') || '<p class="muted">لا توجد وسائط</p>'}
          </div>
          <form class="media-form admin-form">
            <label>النوع
              <select name="kind"><option value="image">صورة</option><option value="video">فيديو</option></select>
            </label>
            <label>ملف <input type="file" name="file" accept="image/*,video/*"></label>
            <label>أو رابط خارجي <input name="url" type="url" placeholder="https://..."></label>
            <button class="btn-small btn-approve" type="submit">إضافة وسيط</button>
          </form>
        </div>
      </div>`).join('') || '<div class="card">لا توجد مشاريع بعد</div>';
    labelFileInputs(list);
  }

  async function reload() {
    projects = await listProjects();
    renderList();
  }

  function projectById(id) {
    return projects.find((p) => p.id === id);
  }

  function openMembers(project) {
    dialogProjectId = project.id;
    dialogNotice.hidden = true;
    const members = project.project_members ?? [];
    dialogMembers.innerHTML = members.map((m) => `
      <div class="member-role-row" data-profile="${escapeHtml(m.profile_id)}">
        <strong>${escapeHtml(m.profiles?.full_name ?? '')}</strong>
        <input class="role-input" value="${escapeHtml(m.role_title ?? '')}" placeholder="الدور">
        <button type="button" class="btn-small btn-approve role-save">حفظ</button>
        <button type="button" class="btn-small btn-delete role-remove">حذف</button>
      </div>`).join('') || '<p class="muted">لا يوجد أعضاء بعد</p>';

    const select = document.getElementById('dialog-profile-select');
    const memberIds = new Set(members.map((m) => m.profile_id));
    select.innerHTML = '';
    for (const p of profiles.filter((p) => !memberIds.has(p.id))) {
      select.appendChild(new Option(`${p.full_name}${p.branches?.name ? ' - ' + p.branches.name : ''}`, p.id));
    }
    if (!dialog.open) dialog.showModal();
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const payload = { title: String(data.get('title') ?? '').trim(), description: String(data.get('description') ?? '').trim() };
    if (!payload.title) return show('العنوان مطلوب');
    try {
      if (editingId) await updateProject(editingId, payload);
      else await createProject(payload);
      editingId = null;
      form.reset();
      form.querySelector('button[type="submit"]').textContent = 'إضافة';
      show('تم الحفظ', 'success');
      await reload();
      document.dispatchEvent(new CustomEvent('admin-data-changed', { detail: 'overview' }));
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  list.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action], button.media-remove');
    if (!button) return;
    const projectId = button.closest('.project-admin')?.dataset.id;
    if (button.classList.contains('media-remove')) {
      try {
        await removeProjectMedia(button.dataset.id);
        await reload();
      } catch { show('حدث خطأ - تأكد من صلاحياتك'); }
      return;
    }
    const project = projectById(projectId);
    if (button.dataset.action === 'edit') {
      editingId = project.id;
      form.title.value = project.title;
      form.description.value = project.description ?? '';
      form.querySelector('button[type="submit"]').textContent = 'تحديث';
      form.scrollIntoView({ behavior: 'smooth' });
    } else if (button.dataset.action === 'media') {
      const box = button.closest('.project-admin').querySelector('.media-box');
      box.hidden = !box.hidden;
    } else if (button.dataset.action === 'members') {
      openMembers(project);
    } else if (button.dataset.action === 'delete') {
      if (!window.confirm('حذف المشروع؟')) return;
      try {
        await deleteProject(project.id);
        await reload();
        document.dispatchEvent(new CustomEvent('admin-data-changed', { detail: 'overview' }));
      } catch { show('حدث خطأ - تأكد من صلاحياتك'); }
    }
  });

  list.addEventListener('submit', async (event) => {
    const mediaForm = event.target.closest('.media-form');
    if (!mediaForm) return;
    event.preventDefault();
    const projectId = mediaForm.closest('.project-admin').dataset.id;
    const data = new FormData(mediaForm);
    const file = data.get('file');
    const urlInput = String(data.get('url') ?? '').trim();
    const kind = String(data.get('kind') ?? 'image');
    try {
      let url = urlInput;
      if (file && file.size) url = await uploadMedia(file, `projects/${projectId}/${Date.now()}-${file.name}`);
      if (!url) return show('اختر ملف أو رابط');
      await addProjectMedia(projectId, { kind, url });
      await reload();
    } catch {
      show('حدث خطأ - تأكد من صلاحياتك');
    }
  });

  document.getElementById('add-member-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const profileId = String(data.get('profileId') ?? '');
    if (!profileId) return showDialog('اختر عضو');
    try {
      await addProjectMember(dialogProjectId, profileId, String(data.get('roleTitle') ?? ''));
      await reload();
      openMembers(projectById(dialogProjectId));
    } catch { showDialog('حدث خطأ - تأكد من صلاحياتك'); }
  });

  dialogMembers.addEventListener('click', async (event) => {
    const row = event.target.closest('.member-role-row');
    if (!row) return;
    const profileId = row.dataset.profile;
    try {
      if (event.target.closest('.role-save')) {
        await updateProjectMemberRole(dialogProjectId, profileId, row.querySelector('.role-input').value);
      } else if (event.target.closest('.role-remove')) {
        await removeProjectMember(dialogProjectId, profileId);
      } else {
        return;
      }
      await reload();
      openMembers(projectById(dialogProjectId));
    } catch { showDialog('حدث خطأ - تأكد من صلاحياتك'); }
  });

  document.getElementById('close-dialog').addEventListener('click', () => dialog.close());

  mountDoctorAchievements(document.getElementById('doctor-achievements-admin'));

  try {
    profiles = await listAllProfilesWithTitles();
    await reload();
    for (const table of ['projects', 'project_media', 'project_members']) {
      subscribeToTable(table, reload);
    }
  } catch {
    show('تعذر تحميل المشاريع');
  }
}
