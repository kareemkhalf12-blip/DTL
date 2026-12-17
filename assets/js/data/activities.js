import { supabase, ensureAffected } from '../supabase-client.js';

const COLUMNS = 'id, branch_id, title, description, category, image_url, created_at, branches(name)';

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

export async function createActivity({ branchId, title, description, category, imageUrl }) {
  const { error } = await supabase.from('activities').insert({
    branch_id: branchId,
    title,
    description: description || null,
    category,
    image_url: imageUrl || null
  });
  if (error) throw error;
}

export async function updateActivity(id, { title, description, category, imageUrl, branchId }) {
  const patch = {
    title,
    description: description || null,
    category,
    image_url: imageUrl || null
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
