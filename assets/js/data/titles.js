import { supabase, ensureAffected } from '../supabase-client.js';

export async function listTitles() {
  const { data, error } = await supabase.from('titles').select('id, name, sort_order').order('sort_order').order('name');
  if (error) throw error;
  return data;
}

export async function createTitle({ name, sortOrder }) {
  const { error } = await supabase.from('titles').insert({ name, sort_order: Number(sortOrder) || 0 });
  if (error) throw error;
}

export async function updateTitle(id, { name, sortOrder }) {
  const { data, error } = await supabase.from('titles').update({ name, sort_order: Number(sortOrder) || 0 }).eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function deleteTitle(id) {
  const { data, error } = await supabase.from('titles').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}
