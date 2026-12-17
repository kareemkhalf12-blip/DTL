import { supabase, ensureAffected } from '../supabase-client.js';

const COLUMNS = 'id, title, description, image_url, video_url, drive_url, created_at';

export async function listCourses() {
  const { data, error } = await supabase.from('courses').select(COLUMNS).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function createCourse({ title, description, imageUrl, videoUrl, driveUrl }) {
  const { error } = await supabase.from('courses').insert({
    title,
    description: description || null,
    image_url: imageUrl || null,
    video_url: videoUrl || null,
    drive_url: driveUrl || null
  });
  if (error) throw error;
}

export async function updateCourse(id, { title, description, imageUrl, videoUrl, driveUrl }) {
  const { data, error } = await supabase.from('courses').update({
    title,
    description: description || null,
    image_url: imageUrl || null,
    video_url: videoUrl || null,
    drive_url: driveUrl || null
  }).eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function deleteCourse(id) {
  const { data, error } = await supabase.from('courses').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}
