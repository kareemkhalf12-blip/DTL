import { supabase } from '../supabase-client.js';
import { uploadFile } from './storage.js';

const COLUMNS = 'id, profile_id, title, department, file_type, url, created_at, profiles(full_name, branches(name))';

export async function listHrFiles() {
  const { data, error } = await supabase.from('hr_files').select(COLUMNS).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

// A file is either uploaded to the private hr-files/ folder (stored as a path)
// or linked from outside (stored as an http(s) URL).
export async function uploadHrFile({ title, department, fileType, file, url }) {
  let finalUrl = url || '';
  if (file && file.size) {
    finalUrl = await uploadFile(file, `hr-files/${Date.now()}-${file.name}`);
  }
  const { error } = await supabase.from('hr_files').insert({
    title,
    department: department || null,
    file_type: fileType || null,
    url: finalUrl
  });
  if (error) throw error;
}

// External links open directly; uploaded files are private and get a signed URL.
export async function fileHref(url) {
  if (/^https?:/i.test(url)) return url;
  const { data, error } = await supabase.storage.from('media').createSignedUrl(url, 3600);
  if (error) throw error;
  return data.signedUrl;
}
