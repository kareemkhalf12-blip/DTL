import { supabase, ensureAffected } from '../supabase-client.js';

const COLUMNS = 'id, profile_id, title, notes, activity_date, created_at';

export async function listSheet(profileId) {
  const { data, error } = await supabase.from('member_activity_sheet')
    .select(COLUMNS).eq('profile_id', profileId)
    .order('activity_date', { ascending: false });
  if (error) throw error;
  return data;
}

export async function addSheetEntry(profileId, { title, notes, activityDate }) {
  const { error } = await supabase.from('member_activity_sheet').insert({
    profile_id: profileId,
    title,
    notes: notes || null,
    activity_date: activityDate || new Date().toISOString().slice(0, 10)
  });
  if (error) throw error;
}

export async function deleteSheetEntry(id) {
  const { data, error } = await supabase.from('member_activity_sheet').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}
