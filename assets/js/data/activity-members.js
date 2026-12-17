import { supabase, ensureAffected } from '../supabase-client.js';

const COLUMNS = 'activity_id, profile_id, role_title, activities(title, category, image_url, branches(name)), profiles(full_name)';

export async function listMyConvoyAssignments() {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase.from('activity_members').select(COLUMNS)
    .eq('profile_id', user.id)
    .order('activity_id');
  if (error) throw error;
  return data;
}

export async function listConvoyAssignments(activityId) {
  const { data, error } = await supabase.from('activity_members')
    .select('activity_id, profile_id, role_title, profiles(full_name)')
    .eq('activity_id', activityId);
  if (error) throw error;
  return data;
}

export async function addConvoyMember(activityId, profileId, roleTitle) {
  const { error } = await supabase.from('activity_members')
    .insert({ activity_id: activityId, profile_id: profileId, role_title: roleTitle || null });
  if (error) throw error;
}

export async function updateConvoyRole(activityId, profileId, roleTitle) {
  const { data, error } = await supabase.from('activity_members')
    .update({ role_title: roleTitle || null }).eq('activity_id', activityId).eq('profile_id', profileId).select('profile_id');
  if (error) throw error;
  ensureAffected(data);
}

export async function removeConvoyMember(activityId, profileId) {
  const { data, error } = await supabase.from('activity_members')
    .delete().eq('activity_id', activityId).eq('profile_id', profileId).select('profile_id');
  if (error) throw error;
  ensureAffected(data);
}
