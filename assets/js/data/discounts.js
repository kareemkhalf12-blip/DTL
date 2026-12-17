import { supabase } from '../supabase-client.js';

const COLUMNS = 'legacy_id, full_name, position, family_members, discount';

export async function getDiscountMember(legacyId) {
  const { data, error } = await supabase
    .from('discount_members')
    .select(COLUMNS)
    .eq('legacy_id', legacyId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getFirstDiscountMember() {
  const { data, error } = await supabase
    .from('discount_members')
    .select(COLUMNS)
    .order('legacy_id')
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function listDiscountOffers() {
  const { data, error } = await supabase
    .from('discount_offers')
    .select('provider, offer, sort_order')
    .order('sort_order');
  if (error) throw error;
  return data;
}

export async function listDiscountMembers() {
  const { data, error } = await supabase
    .from('discount_members')
    .select('legacy_id, full_name')
    .order('legacy_id');
  if (error) throw error;
  return data;
}
