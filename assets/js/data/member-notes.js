import { supabase } from '../supabase-client.js';

const COLUMNS = 'id, profile_id, subject, body, attachment_url, status, created_at, profiles(full_name), note_replies(id, body, created_at, author_id, profiles(full_name))';

export async function listMemberNotes() {
  const { data, error } = await supabase.from('member_notes')
    .select(COLUMNS).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function createNote({ subject, body, attachmentUrl }) {
  const { error } = await supabase.from('member_notes').insert({
    subject,
    body,
    attachment_url: attachmentUrl || null
  });
  if (error) throw error;
}

export async function addNoteReply(noteId, body) {
  const { error } = await supabase.from('note_replies').insert({ note_id: noteId, body });
  if (error) throw error;
}
