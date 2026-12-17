import { supabase } from '../supabase-client.js';

// Returns the signed-in user's profile with joined branch/committee info.
export async function getOwnProfile() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, role, status, branch_id, committee_id, branches(name), committees(code)')
    .eq('id', user.id)
    .single();
  if (error) throw error;
  return {
    ...data,
    branch_name: data.branches?.name ?? null,
    committee_code: data.committees?.code ?? null
  };
}

export async function signOut() {
  await supabase.auth.signOut();
}
