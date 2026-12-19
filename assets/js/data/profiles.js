import { supabase, ensureAffected } from '../supabase-client.js';

// Returns the signed-in user's profile with joined branch/committee info.
// In Quick Access the page is opened with ?view=<profile id>: the server only
// returns that profile to a Super Admin / HR with an open read-only session.
export async function getOwnProfile() {
  const viewId = new URLSearchParams(window.location.search).get('view');
  if (viewId) {
    const { data, error } = await supabase.rpc('quick_access_profile', { p_profile: viewId });
    if (error) throw error;
    const row = data?.[0];
    return row ? { ...row } : null;
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, role, status, membership_status, avatar_url, branch_id, committee_id, branches(name, slug), committees(code)')
    .eq('id', user.id)
    .single();
  if (error) throw error;
  return {
    ...data,
    branch_name: data.branches?.name ?? null,
    branch_slug: data.branches?.slug ?? null,
    committee_code: data.committees?.code ?? null
  };
}

export async function signOut() {
  await supabase.auth.signOut();
}

// Members edit only basic personal fields - role/status/committee are HR-controlled.
export async function updateOwnProfile({ phone, avatarUrl }) {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase.from('profiles')
    .update({ phone, avatar_url: avatarUrl })
    .eq('id', user.id).select('id');
  if (error) throw error;
  ensureAffected(data);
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

// Members of one branch (HR supervisors - enforced by RLS).
export async function listBranchMembers(branchId) {
  const { data, error } = await supabase.from('profiles')
    .select('id, full_name, phone, role, status, membership_status, branches(name), committees(code)')
    .eq('branch_id', branchId)
    .eq('role', 'member')
    .order('full_name');
  if (error) throw error;
  return data;
}

// Removes the profile AND the auth account (the RPC also checks the caller).
export async function deleteProfile(id) {
  const { error } = await supabase.rpc('delete_member', { p_profile: id });
  if (error) throw error;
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
  const { data, error } = await supabase.from('profiles').update({ membership_status: membershipStatus }).eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

// Replaces the member's titles with exactly titleIds in one transaction.
// Super Admin only - enforced inside the RPC and by RLS.
export async function setMemberTitles(profileId, titleIds) {
  const { error } = await supabase.rpc('set_member_titles', { p_profile: profileId, p_titles: titleIds });
  if (error) throw error;
}
