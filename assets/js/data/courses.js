import { supabase, ensureAffected } from '../supabase-client.js';

const COLUMNS = 'id, title, description, image_url, video_url, drive_url, instructor, starts_at, duration, status, location, link, materials, published, branch_id, created_at';

function courseRow({ title, description, imageUrl, videoUrl, driveUrl, instructor, startsAt, duration, status, location, link, materials, published, branchId }) {
  return {
    title,
    description: description || null,
    image_url: imageUrl || null,
    video_url: videoUrl || null,
    drive_url: driveUrl || null,
    instructor: instructor || null,
    starts_at: startsAt || null,
    duration: duration || null,
    status: status || 'upcoming',
    location: location || null,
    link: link || null,
    materials: materials ?? [],
    published: Boolean(published),
    ...(branchId ? { branch_id: branchId } : {})
  };
}

export async function listCourses() {
  const { data, error } = await supabase.from('courses').select(COLUMNS).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function createCourse(fields) {
  const { error } = await supabase.from('courses').insert(courseRow(fields));
  if (error) throw error;
}

export async function updateCourse(id, fields) {
  const { data, error } = await supabase.from('courses').update(courseRow(fields)).eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function deleteCourse(id) {
  const { data, error } = await supabase.from('courses').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}
