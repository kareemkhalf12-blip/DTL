import { supabase, ensureAffected } from '../supabase-client.js';

const COLUMNS = 'id, title, description, created_at, project_media(id, kind, url), project_members(profile_id, role_title, profiles(full_name))';

export async function listProjects() {
  const { data, error } = await supabase.from('projects').select(COLUMNS).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function createProject({ title, description }) {
  const { error } = await supabase.from('projects').insert({ title, description: description || null });
  if (error) throw error;
}

export async function updateProject(id, { title, description }) {
  const { data, error } = await supabase.from('projects').update({ title, description: description || null }).eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function deleteProject(id) {
  const { data, error } = await supabase.from('projects').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function addProjectMedia(projectId, { kind, url }) {
  const { error } = await supabase.from('project_media').insert({ project_id: projectId, kind, url });
  if (error) throw error;
}

export async function removeProjectMedia(id) {
  const { data, error } = await supabase.from('project_media').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function addProjectMember(projectId, profileId, roleTitle) {
  const { error } = await supabase.from('project_members').insert({ project_id: projectId, profile_id: profileId, role_title: roleTitle || null });
  if (error) throw error;
}

export async function updateProjectMemberRole(projectId, profileId, roleTitle) {
  const { data, error } = await supabase.from('project_members').update({ role_title: roleTitle || null })
    .eq('project_id', projectId).eq('profile_id', profileId).select('profile_id');
  if (error) throw error;
  ensureAffected(data);
}

export async function removeProjectMember(projectId, profileId) {
  const { data, error } = await supabase.from('project_members').delete()
    .eq('project_id', projectId).eq('profile_id', profileId).select('profile_id');
  if (error) throw error;
  ensureAffected(data);
}
