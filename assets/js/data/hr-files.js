import { supabase } from '../supabase-client.js';
import { uploadMedia } from './storage.js';

const COLUMNS = 'id, profile_id, title, department, file_type, url, created_at, profiles(full_name, branches(name))';

export async function listHrFiles() {
  const { data, error } = await supabase.from('hr_files').select(COLUMNS).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

// A file is either uploaded to the media bucket or linked from outside.
export async function uploadHrFile({ title, department, fileType, file, url }) {
  let finalUrl = url || '';
  if (file && file.size) {
    finalUrl = await uploadMedia(file, `hr-files/${Date.now()}-${file.name}`);
  }
  const { error } = await supabase.from('hr_files').insert({
    title,
    department: department || null,
    file_type: fileType || null,
    url: finalUrl
  });
  if (error) throw error;
}
