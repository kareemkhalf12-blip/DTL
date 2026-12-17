import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const isConfigured = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const supabase = isConfigured() ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

// A write filtered out by RLS returns 0 rows without an error - never report it as success.
export function ensureAffected(rows) {
  if (!rows?.length) throw new Error('غير مسموح');
  return rows;
}
