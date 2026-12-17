import { supabase } from '../supabase-client.js';

const COLUMNS = 'id, full_name, title, image_url, sort_order';

export async function listBoardMembers() {
  const { data, error } = await supabase
    .from('board_members')
    .select(COLUMNS)
    .order('sort_order')
    .order('created_at');
  if (error) throw error;
  return data;
}

export async function createBoardMember({ fullName, title, imageUrl, sortOrder }) {
  const { error } = await supabase.from('board_members').insert({
    full_name: fullName,
    title: title || null,
    image_url: imageUrl || null,
    sort_order: Number(sortOrder) || 0
  });
  if (error) throw error;
}

export async function updateBoardMember(id, { fullName, title, imageUrl, sortOrder }) {
  const { error } = await supabase.from('board_members').update({
    full_name: fullName,
    title: title || null,
    image_url: imageUrl || null,
    sort_order: Number(sortOrder) || 0
  }).eq('id', id);
  if (error) throw error;
}

export async function deleteBoardMember(id) {
  const { error } = await supabase.from('board_members').delete().eq('id', id);
  if (error) throw error;
}
