import { supabase } from '../supabase-client.js';

// Fire-and-forget audit entry - a logging failure must never break the action.
export async function logAudit(action, entity, entityId = null, meta = null) {
  try {
    await supabase.from('audit_log').insert({ action, entity, entity_id: entityId, meta });
  } catch {
    // ignore
  }
}
