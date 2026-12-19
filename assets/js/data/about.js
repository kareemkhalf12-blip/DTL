import { supabase } from '../supabase-client.js';

export async function getAboutSettings() {
  const { data, error } = await supabase.from('about_settings').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateAboutSettings({ title, subtitle, content }) {
  const { data, error } = await supabase.from('about_settings')
    .update({
      title,
      subtitle,
      content,
      updated_at: new Date().toISOString()
    })
    .eq('id', 1).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('غير مسموح');
}
