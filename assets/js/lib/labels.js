export const ROLE_LABELS = { super_admin: 'Super Admin', supervisor: 'مشرف', member: 'عضو' };
export const STATUS_LABELS = { pending: 'قيد المراجعة', active: 'نشط', rejected: 'مرفوض', suspended: 'موقوف' };
export const committeeLabel = (code) => (code === 'Pharmacy' ? 'فريق الصيدلة' : code);
export const MEMBERSHIP_LABELS = { active: 'نشط', volunteer: 'متطوع', suspended: 'موقوف', alumni: 'منتهي' };
export const membershipLabel = (status) => MEMBERSHIP_LABELS[status] ?? status;
export const COURSE_STATUS_LABELS = { upcoming: 'قادمة', ongoing: 'جارية', finished: 'منتهية' };
export const courseStatusLabel = (status) => COURSE_STATUS_LABELS[status] ?? status;
