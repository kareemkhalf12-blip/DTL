import { supabase } from '../supabase-client.js';

export async function listBranches() {
  const { data, error } = await supabase.from('branches').select('id, name, slug').order('slug', { ascending: false });
  if (error) throw error;
  return data;
}

export async function listCommittees(branchId) {
  const { data, error } = await supabase
    .from('committees')
    .select('id, code, kind')
    .eq('branch_id', branchId);
  if (error) throw error;
  return data;
}

export async function getCommitteeBySlug(branchSlug, code) {
  const { data, error } = await supabase
    .from('committees')
    .select('id, code, kind, branch_id, branches!inner(name, slug)')
    .eq('code', code)
    .eq('branches.slug', branchSlug)
    .maybeSingle();
  if (error) throw error;
  return data;
}
