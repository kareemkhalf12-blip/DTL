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

// HR supervisor scope (mirrors is_hr_supervisor() in the database).
export const isHrSupervisor = (p) => isApproved(p) && p.role === 'supervisor' && p.committee_code === 'HR';
export const isFrSupervisor = (p) => isApproved(p) && p.role === 'supervisor' && p.committee_code === 'FR';
export const isPharmacyTeam = (p) => isApproved(p) && p.committee_code === 'Pharmacy';
export const canManageProjects = (p) => isSuperAdmin(p) || isHrSupervisor(p);
export const canManageCodes = (p) => isSuperAdmin(p) || isHrSupervisor(p);
export const canManageCourses = (p) => isSuperAdmin(p) || isHrSupervisor(p);
export const canManageHrMembers = (p) => isHrSupervisor(p);
export const canReadAllFeedback = (p) => isSuperAdmin(p) || isHrSupervisor(p);
