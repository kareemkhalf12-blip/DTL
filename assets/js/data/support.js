import { supabase, ensureAffected } from '../supabase-client.js';

const REQUEST_COLUMNS = 'id, branch_id, committee_id, title, details, needed, deadline, priority, status, created_by, created_at, closed_at, committees(code, branches(name, slug)), author:profiles!support_requests_created_by_fkey(full_name)';
const RESPONSE_COLUMNS = 'request_id, profile_id, decision, created_at, updated_at, profiles(full_name)';

export async function listSupportRequests() {
  const { data, error } = await supabase.from('support_requests')
    .select(REQUEST_COLUMNS).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function listSupportResponses() {
  const { data, error } = await supabase.from('support_responses')
    .select(RESPONSE_COLUMNS).order('created_at');
  if (error) throw error;
  return data;
}

export async function createSupportRequest({ committeeId, title, details, needed, deadline, priority }) {
  const { error } = await supabase.from('support_requests').insert({
    committee_id: committeeId,
    title,
    details,
    needed: Number(needed) || 1,
    deadline: deadline || null,
    priority: priority || 'normal'
  });
  if (error) throw error;
}

export async function setSupportStatus(id, status) {
  const { data, error } = await supabase.from('support_requests')
    .update({ status }).eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function updateSupportRequest(id, { title, details, needed, deadline, priority }) {
  const { data, error } = await supabase.from('support_requests')
    .update({
      title, details, needed: Number(needed) || 1,
      deadline: deadline || null, priority: priority || 'normal'
    })
    .eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function listPendingMembers(requestId) {
  const { data, error } = await supabase.rpc('support_pending_members', { p_request: requestId });
  if (error) throw error;
  return data;
}

// Upsert: a member may change their answer while the request is open.
export async function respondToRequest(requestId, decision) {
  const { error } = await supabase.from('support_responses')
    .upsert({ request_id: requestId, decision }, { onConflict: 'request_id,profile_id' });
  if (error) throw error;
}

export async function listSupportNotifications() {
  const { data, error } = await supabase.from('notifications')
    .select('id, title, body, link, read_at, created_at')
    .order('created_at', { ascending: false }).limit(20);
  if (error) throw error;
  return data;
}

export async function markNotificationsRead() {
  const { error } = await supabase.from('notifications')
    .update({ read_at: new Date().toISOString() })
    .is('read_at', null);
  if (error) throw error;
}
