// UI mirrors of the database rules (RLS policies + guard trigger).
// They decide what to render; the database decides what is allowed.

export const isApproved = (p) => Boolean(p) && p.status === 'active';
export const isPending = (p) => Boolean(p) && p.status === 'pending';
export const isSuperAdmin = (p) => Boolean(p) && p.role === 'super_admin' && isApproved(p);
export const canApproveMembers = (p) => isApproved(p) && p.role === 'supervisor' && p.committee_code === 'HR';
export const canApproveSupervisors = (p) => isSuperAdmin(p);
export const canManageActivities = (p) => isSuperAdmin(p) || (isApproved(p) && p.role === 'supervisor' && p.committee_code === 'HR');
export const canManageBoard = (p) => isSuperAdmin(p);
export const canManagePharmacies = (p) => isSuperAdmin(p) || (isApproved(p) && p.role === 'supervisor' && p.committee_code === 'Pharmacy');
