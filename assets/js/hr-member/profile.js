import { renderProfileEditor } from '../profile-editor.js';

export function renderMyProfile(profile) {
  renderProfileEditor(document.getElementById('tab-profile'), profile);
}
