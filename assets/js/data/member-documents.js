import { supabase, ensureAffected } from '../supabase-client.js';
import { uploadFile } from './storage.js';

// profiles is embedded through profile_id explicitly: reviewed_by is a second FK to profiles.
const COLUMNS = 'id, profile_id, title, note, url, file_type, status, reviewed_by, reviewed_at, created_at, profiles!member_documents_profile_id_fkey(full_name, branches(name))';

export async function listMemberDocuments() {
  const { data, error } = await supabase.from('member_documents').select(COLUMNS).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function listMyDocuments() {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase.from('member_documents').select(COLUMNS)
    .eq('profile_id', user.id).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function uploadMemberDocument({ title, note, fileType, file, url }) {
  const { data: { user } } = await supabase.auth.getUser();
  let finalUrl = url || '';
  if (file && file.size) {
    finalUrl = await uploadFile(file, `member-files/${user.id}/${Date.now()}-${file.name}`);
  }
  const { error } = await supabase.from('member_documents').insert({
    title,
    note: note || null,
    file_type: fileType || null,
    url: finalUrl
  });
  if (error) throw error;
}

export async function markDocumentSeen(id) {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase.from('member_documents')
    .update({ status: 'seen', reviewed_by: user.id, reviewed_at: new Date().toISOString() })
    .eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function deleteMemberDocument(doc) {
  const { data, error } = await supabase.from('member_documents').delete().eq('id', doc.id).select('id');
  if (error) throw error;
  ensureAffected(data);
  if (!/^https?:/i.test(doc.url)) {
    await supabase.storage.from('media').remove([doc.url]);
  }
}
