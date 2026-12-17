import { renderActivitiesAdmin } from '../activities-admin.js';

export async function renderProjects() {
  const panel = document.getElementById('tab-projects');
  panel.innerHTML = `
    <h3 class="panel-title">القوافل وحملات التوعية</h3>
    <div id="activities-admin" class="panel"></div>`;
  await renderActivitiesAdmin({ role: 'super_admin' });
}
