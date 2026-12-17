import { supabase, ensureAffected } from '../supabase-client.js';

const COLUMNS = 'id, branch_id, name, description, image_url, sort_order, created_at, branches(name)';

export async function listPharmacies() {
  const { data, error } = await supabase
    .from('pharmacies')
    .select(COLUMNS)
    .order('sort_order')
    .order('created_at');
  if (error) throw error;
  return data;
}

export async function listPharmaciesByBranch(branchId) {
  const { data, error } = await supabase
    .from('pharmacies')
    .select(COLUMNS)
    .eq('branch_id', branchId)
    .order('sort_order')
    .order('created_at');
  if (error) throw error;
  return data;
}

export async function createPharmacy({ branchId, name, description, imageUrl, sortOrder }) {
  const { error } = await supabase.from('pharmacies').insert({
    branch_id: branchId,
    name,
    description: description || null,
    image_url: imageUrl || null,
    sort_order: Number(sortOrder) || 0
  });
  if (error) throw error;
}

export async function updatePharmacy(id, { name, description, imageUrl, sortOrder }) {
  const { data, error } = await supabase.from('pharmacies').update({
    name,
    description: description || null,
    image_url: imageUrl || null,
    sort_order: Number(sortOrder) || 0
  }).eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function deletePharmacy(id) {
  const { data, error } = await supabase.from('pharmacies').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}
