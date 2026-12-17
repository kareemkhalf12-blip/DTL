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

// Pending members of one branch (HR supervisors only - enforced by RLS).
export async function listPendingMembers(branchId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, created_at')
    .eq('branch_id', branchId)
    .eq('role', 'member')
    .eq('status', 'pending')
    .order('created_at');
  if (error) throw error;
  return data;
}

// Approve ('active') or reject ('rejected') an account. Returns affected rows.
export async function setProfileStatus(id, status) {
  const { data, error } = await supabase
    .from('profiles')
    .update({ status })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  return data?.length ?? 0;
}

// Pending supervisor accounts (Super Admin only - enforced by RLS).
export async function listPendingSupervisors() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, created_at, branches(name), committees(code)')
    .eq('role', 'supervisor')
    .eq('status', 'pending')
    .order('created_at');
  if (error) throw error;
  return data;
}

// Every account (Super Admin only - enforced by RLS).
export async function listAllProfiles() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, role, status, branches(name), committees(code)')
    .order('created_at');
  if (error) throw error;
  return data;
}

// Directory rows with titles + membership (Super Admin only - enforced by RLS).
export async function listAllProfilesWithTitles() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, role, status, membership_status, branches(name), committees(code), member_titles(title_id, titles(name))')
    .order('full_name');
  if (error) throw error;
  return data;
}

export async function setMembershipStatus(id, membershipStatus) {
  const { error } = await supabase.from('profiles').update({ membership_status: membershipStatus }).eq('id', id);
  if (error) throw error;
}

// Replaces the member's titles with exactly titleIds (Super Admin only - enforced by RLS).
export async function setMemberTitles(profileId, titleIds) {
  const { error: deleteError } = await supabase.from('member_titles').delete().eq('profile_id', profileId);
  if (deleteError) throw deleteError;
  if (!titleIds.length) return;
  const { error } = await supabase.from('member_titles').insert(titleIds.map((titleId) => ({ profile_id: profileId, title_id: titleId })));
  if (error) throw error;
}
