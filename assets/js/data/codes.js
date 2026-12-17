import { supabase, ensureAffected } from '../supabase-client.js';

const COLUMNS = 'id, committee_id, target_role, code, max_uses, used_count, expires_at, created_at, committees(code, branches(name))';

export async function listCodes() {
  const { data, error } = await supabase.from('invite_codes').select(COLUMNS).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function createCode({ committeeId, targetRole, code, maxUses, expiresAt }) {
  const { error } = await supabase.from('invite_codes').insert({
    committee_id: committeeId,
    target_role: targetRole,
    code,
    max_uses: Number(maxUses) || 1,
    expires_at: expiresAt || null
  });
  if (error) throw error;
}

export async function updateCode(id, { maxUses, expiresAt }) {
  const { data, error } = await supabase.from('invite_codes')
    .update({ max_uses: Number(maxUses) || 1, expires_at: expiresAt || null })
    .eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function deleteCode(id) {
  const { data, error } = await supabase.from('invite_codes').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}
