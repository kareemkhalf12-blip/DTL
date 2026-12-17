import { supabase } from '../supabase-client.js';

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
