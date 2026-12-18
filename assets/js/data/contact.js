import { supabase } from '../supabase-client.js';

export async function getContactSettings() {
  const { data, error } = await supabase.from('contact_settings').select('whatsapp_url, email, location').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateContactSettings({ whatsappUrl, email, location }) {
  const { data, error } = await supabase.from('contact_settings')
    .update({ whatsapp_url: whatsappUrl, email, location, updated_at: new Date().toISOString() })
    .eq('id', 1).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('غير مسموح');
}

export async function getDonationSettings() {
  const { data, error } = await supabase.from('donation_settings')
    .select('bank_name, vodafone_cash, instapay, hotline, note').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateDonationSettings({ bankName, vodafoneCash, instapay, hotline, note }) {
  const { data, error } = await supabase.from('donation_settings')
    .update({ bank_name: bankName, vodafone_cash: vodafoneCash, instapay, hotline, note, updated_at: new Date().toISOString() })
    .eq('id', 1).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('غير مسموح');
}

// Public home page form (anon is allowed to insert, never to read).
export async function sendContactMessage({ name, contact, subject, message }) {
  const { error } = await supabase.from('contact_messages').insert({ name, contact, subject: subject || null, message });
  if (error) throw error;
}

export async function listContactMessages() {
  const { data, error } = await supabase.from('contact_messages')
    .select('id, name, contact, subject, message, status, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function markContactMessageRead(id) {
  const { data, error } = await supabase.from('contact_messages').update({ status: 'read' }).eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('غير مسموح');
}

export async function deleteContactMessage(id) {
  const { data, error } = await supabase.from('contact_messages').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('غير مسموح');
}
