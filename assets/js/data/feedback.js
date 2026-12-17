import { supabase } from '../supabase-client.js';

// The author is the caller: feedback.profile_id defaults to auth.uid() server-side.
export async function insertFeedback(message) {
  const { error } = await supabase.from('feedback').insert({ message });
  if (error) throw error;
}

// RLS decides what comes back: HR supervisors see their branch, Super Admin everything.
export async function listFeedback() {
  const { data, error } = await supabase
    .from('feedback')
    .select('id, message, created_at, profiles(full_name, branches(name))')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
