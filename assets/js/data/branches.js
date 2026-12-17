import { supabase } from '../supabase-client.js';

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
