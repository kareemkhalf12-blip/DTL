import { supabase } from '../supabase-client.js';

export async function getImpactStats() {
  const { data, error } = await supabase.from('impact_stats').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateImpactStats(stats) {
  const { data, error } = await supabase.from('impact_stats')
    .update({
      beneficiaries: stats.beneficiaries,
      volunteers: stats.volunteers,
      activities: stats.activities,
      branches: stats.branches,
      updated_at: new Date().toISOString()
    })
    .eq('id', 1).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('غير مسموح');
}
