import { supabase } from '../supabase-client.js';

// Supabase Storage only accepts safe ASCII object keys, so clean every path segment.
export function safeStoragePath(path) {
  return String(path ?? '')
    .split('/')
    .map((segment) => segment.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, ''))
    .filter(Boolean)
    .join('/');
}

// Uploads a file and returns its storage path (for private folders served via signed URLs).
export async function uploadFile(file, path) {
  const { error } = await supabase.storage.from('media').upload(path, file, { upsert: true });
  if (error) throw error;
  return path;
}

// Uploads to the `media` bucket (public read, Super Admin write - see the storage migration).
export async function uploadMedia(file, path) {
  const key = safeStoragePath(path) || `uploads/${Date.now()}`;
  const { error } = await supabase.storage.from('media').upload(key, file, { upsert: true });
  if (error) throw error;
  const { data } = supabase.storage.from('media').getPublicUrl(key);
  return data.publicUrl;
}
