import { supabase } from '../supabase-client.js';

// Uploads to the `media` bucket (public read, Super Admin write - see the storage migration).
export async function uploadMedia(file, path) {
  const { error } = await supabase.storage.from('media').upload(path, file, { upsert: true });
  if (error) throw error;
  const { data } = supabase.storage.from('media').getPublicUrl(path);
  return data.publicUrl;
}
