import { supabase } from '../supabase-client.js';

export async function listMessageContacts() {
  const { data, error } = await supabase.rpc('message_contacts');
  if (error) throw error;
  return data;
}

export async function listConversation(otherId) {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase.from('messages')
    .select('id, sender_id, receiver_id, body, attachment_url, image_url, read_at, created_at')
    .or(`and(sender_id.eq.${user.id},receiver_id.eq.${otherId}),and(sender_id.eq.${otherId},receiver_id.eq.${user.id})`)
    .order('created_at');
  if (error) throw error;
  return data;
}

export async function sendMessage({ receiverId, body, attachmentUrl, imageUrl }) {
  const { error } = await supabase.from('messages').insert({
    receiver_id: receiverId,
    body: body || null,
    attachment_url: attachmentUrl || null,
    image_url: imageUrl || null
  });
  if (error) throw error;
}

export async function countUnreadMessages() {
  const { data: { user } } = await supabase.auth.getUser();
  const { count, error } = await supabase.from('messages')
    .select('*', { count: 'exact', head: true })
    .eq('receiver_id', user.id)
    .is('read_at', null);
  if (error) throw error;
  return count ?? 0;
}

export async function markConversationRead(otherId) {
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from('messages')
    .update({ read_at: new Date().toISOString() })
    .eq('receiver_id', user.id).eq('sender_id', otherId).is('read_at', null);
  if (error) throw error;
}

// Super Admin overview of every conversation (read-only - row access enforced by RLS).
export async function listAllMessages() {
  const { data, error } = await supabase.from('messages')
    .select('id, sender_id, receiver_id, body, attachment_url, image_url, read_at, created_at, sender:profiles!messages_sender_id_fkey(full_name), receiver:profiles!messages_receiver_id_fkey(full_name)')
    .order('created_at', { ascending: false }).limit(500);
  if (error) throw error;
  return data;
}
