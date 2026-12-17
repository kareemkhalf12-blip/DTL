import { supabase } from '../supabase-client.js';

// Subscribes to every change of one table and calls onChange (throttled).
// Returns an unsubscribe function. RLS still decides what the client receives.
export function subscribeToTable(table, onChange) {
  if (!supabase) return () => {};
  let timer = null;
  const schedule = () => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      onChange();
    }, 400);
  };
  const channel = supabase
    .channel(`realtime-${table}-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, schedule)
    .subscribe();
  return () => supabase.removeChannel(channel);
}
