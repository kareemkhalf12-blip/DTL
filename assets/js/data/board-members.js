import { supabase, ensureAffected } from '../supabase-client.js';

const COLUMNS = 'id, full_name, title, image_url, sort_order, year';

export async function listBoardMembers() {
  const { data, error } = await supabase
    .from('board_members')
    .select(COLUMNS)
    .order('sort_order')
    .order('created_at');
  if (error) throw error;
  return data;
}

export async function listBoardMembersByYear(year) {
  const { data, error } = await supabase
    .from('board_members')
    .select(COLUMNS)
    .eq('year', year)
    .order('sort_order')
    .order('created_at');
  if (error) throw error;
  return data;
}

export async function listBoardYears() {
  const { data, error } = await supabase.from('board_members').select('year').not('year', 'is', null);
  if (error) throw error;
  return [...new Set(data.map((r) => r.year))].sort((a, b) => b - a);
}

export async function createBoardMember({ fullName, title, imageUrl, sortOrder, year }) {
  const { error } = await supabase.from('board_members').insert({
    full_name: fullName,
    title: title || null,
    image_url: imageUrl || null,
    sort_order: Number(sortOrder) || 0,
    year: year ? Number(year) : null
  });
  if (error) throw error;
}

export async function updateBoardMember(id, { fullName, title, imageUrl, sortOrder, year }) {
  const { data, error } = await supabase.from('board_members').update({
    full_name: fullName,
    title: title || null,
    image_url: imageUrl || null,
    sort_order: Number(sortOrder) || 0,
    year: year ? Number(year) : null
  }).eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function deleteBoardMember(id) {
  const { data, error } = await supabase.from('board_members').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}
