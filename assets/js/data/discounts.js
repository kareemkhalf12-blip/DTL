import { supabase, ensureAffected } from '../supabase-client.js';
import { uploadFile } from './storage.js';

const OFFER = 'id, provider, offer, discount_percent, image_url, status, show_on_home, sort_order, created_at';
const MEMBER = 'id, legacy_id, full_name, position, discount, description, image_url, status, show_on_home, sort_order, created_at';

// ---------- offers (the partner/sponsor list) ----------
export async function listOffers() {
  const { data, error } = await supabase.from('discount_offers').select(OFFER).order('sort_order').order('created_at');
  if (error) throw error;
  return data;
}

export async function saveOffer(id, values) {
  const row = {
    provider: values.provider,
    offer: values.offer,
    discount_percent: values.discountPercent || null,
    image_url: values.imageUrl || null,
    status: values.status || 'active',
    show_on_home: Boolean(values.showOnHome),
    sort_order: Number(values.sortOrder) || 0
  };
  const query = id
    ? supabase.from('discount_offers').update(row).eq('id', id).select('id')
    : supabase.from('discount_offers').insert(row).select('id');
  const { data, error } = await query;
  if (error) throw error;
  ensureAffected(data);
}

export async function deleteOffer(id) {
  const { data, error } = await supabase.from('discount_offers').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

// ---------- member discount directory ----------
export async function listDiscountMembers() {
  const { data, error } = await supabase.from('discount_members').select(MEMBER).order('sort_order').order('legacy_id');
  if (error) throw error;
  return data;
}

export async function saveDiscountMember(id, values) {
  const row = {
    full_name: values.fullName,
    position: values.position || null,
    discount: values.discount || null,
    description: values.description || null,
    image_url: values.imageUrl || null,
    status: values.status || 'active',
    show_on_home: Boolean(values.showOnHome),
    sort_order: Number(values.sortOrder) || 0
  };
  let query;
  if (id) {
    query = supabase.from('discount_members').update(row).eq('id', id).select('id');
  } else {
    // legacy_id keeps the old ?id=N links working and is required for new rows.
    const { data: max, error: maxError } = await supabase.from('discount_members').select('legacy_id').order('legacy_id', { ascending: false }).limit(1);
    if (maxError) throw maxError;
    row.legacy_id = (max?.[0]?.legacy_id ?? 0) + 1;
    query = supabase.from('discount_members').insert(row).select('id');
  }
  const { data, error } = await query;
  if (error) throw error;
  ensureAffected(data);
}

export async function deleteDiscountMember(id) {
  const { data, error } = await supabase.from('discount_members').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

// ---------- public home page ----------
export async function listHomeSponsors() {
  const { data, error } = await supabase.from('discount_offers')
    .select('id, provider, image_url, sort_order')
    .eq('show_on_home', true).eq('status', 'active')
    .order('sort_order');
  if (error) throw error;
  return data;
}

export async function uploadDiscountImage(file) {
  return uploadFile(file, `discounts/${Date.now()}-${file.name}`);
}

// Stored paths live in the public `media` bucket; full URLs pass through.
export function discountImageUrl(path) {
  if (!path) return null;
  if (/^https?:/i.test(path)) return path;
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}

// ---------- used by the public discounts page (site.html) ----------
const SITE_COLUMNS = 'legacy_id, full_name, position, family_members, discount';

export async function getDiscountMember(legacyId) {
  const { data, error } = await supabase
    .from('discount_members')
    .select(SITE_COLUMNS)
    .eq('legacy_id', legacyId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getFirstDiscountMember() {
  const { data, error } = await supabase
    .from('discount_members')
    .select(SITE_COLUMNS)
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
