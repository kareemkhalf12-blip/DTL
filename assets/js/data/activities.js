import { supabase, ensureAffected } from '../supabase-client.js';

const COLUMNS = 'id, branch_id, title, description, category, image_url, video_url, created_at, branches(name), activity_media(id, kind, url, sort_order)';

export async function listActivities() {
  const { data, error } = await supabase
    .from('activities')
    .select(COLUMNS)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function listActivitiesByBranch(branchId) {
  const { data, error } = await supabase
    .from('activities')
    .select(COLUMNS)
    .eq('branch_id', branchId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function createActivity({ branchId, title, description, category, imageUrl, videoUrl }) {
  const { error } = await supabase.from('activities').insert({
    branch_id: branchId,
    title,
    description: description || null,
    category,
    image_url: imageUrl || null,
    video_url: videoUrl || null
  });
  if (error) throw error;
}

export async function updateActivity(id, { title, description, category, imageUrl, videoUrl, branchId }) {
  const patch = {
    title,
    description: description || null,
    category,
    image_url: imageUrl || null,
    video_url: videoUrl || null
  };
  if (branchId) patch.branch_id = branchId;
  const { data, error } = await supabase.from('activities').update(patch).eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function deleteActivity(id) {
  const { data, error } = await supabase.from('activities').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function addActivityMedia(activityId, { kind, url }) {
  const { error } = await supabase.from('activity_media').insert({ activity_id: activityId, kind, url });
  if (error) throw error;
}

export async function removeActivityMedia(id) {
  const { data, error } = await supabase.from('activity_media').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}
