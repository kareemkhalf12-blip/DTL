import { supabase, ensureAffected } from '../supabase-client.js';

export const FIELDS = [
  ['trade_name', 'اسم الدواء (التجاري)'],
  ['scientific_name', 'الاسم العلمي / المادة الفعالة'],
  ['dosage_form', 'الشكل الدوائي'],
  ['strength', 'التركيز / الجرعة'],
  ['usage', 'الاستخدام (طريقة الاستخدام)'],
  ['indications', 'بيعالج إيه (دواعي الاستعمال)'],
  ['contraindications', 'موانع الاستعمال'],
  ['side_effects', 'الأعراض الجانبية'],
  ['warnings', 'تحذيرات وتفاعلات دوائية'],
  ['notes', 'ملاحظات']
];

const COLUMNS = 'id, pharmacy_id, trade_name, scientific_name, dosage_form, strength, usage, indications, contraindications, side_effects, warnings, notes, created_at, updated_at, pharmacies(name)';

const toRow = (values) => {
  const row = { pharmacy_id: values.pharmacyId || null };
  for (const [field] of FIELDS) row[field] = values[field] || null;
  row.trade_name = values.trade_name;
  return row;
};

export async function listMedicines() {
  const { data, error } = await supabase.from('medicines')
    .select(COLUMNS).order('trade_name');
  if (error) throw error;
  return data;
}

export async function createMedicine(values) {
  const { data, error } = await supabase.from('medicines').insert(toRow(values)).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function updateMedicine(id, values) {
  const { data, error } = await supabase.from('medicines')
    .update({ ...toRow(values), updated_at: new Date().toISOString() })
    .eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

export async function deleteMedicine(id) {
  const { data, error } = await supabase.from('medicines').delete().eq('id', id).select('id');
  if (error) throw error;
  ensureAffected(data);
}

// Public gallery for the home page: each pharmacy with the names of its medicines.
export async function listPharmacyGallery() {
  const { data, error } = await supabase.from('pharmacies')
    .select('id, name, image_url, sort_order, branches(name), medicines(id, trade_name)')
    .order('sort_order').order('created_at');
  if (error) throw error;
  return data;
}

export function pharmacyImageUrl(path) {
  if (!path) return null;
  if (/^https?:/i.test(path)) return path;
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}
