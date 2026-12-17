const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegistration({ fullName, email, password, role, branchId, committeeId, code, committees = [] }) {
  const errors = [];

  if (!fullName || !fullName.trim()) errors.push('الاسم مطلوب');
  if (!email || !EMAIL.test(email)) errors.push('البريد الإلكتروني غير صحيح');
  if (!password || password.length < 8) errors.push('كلمة المرور 8 أحرف على الأقل');
  if (role !== 'member' && role !== 'supervisor') errors.push('نوع الحساب غير صحيح');

  if (role === 'supervisor') {
    // The invite code decides the committee, so branch/committee are not asked.
    if (!code || !code.trim()) errors.push('كود المشرف مطلوب');
  } else {
    if (!branchId) errors.push('الفرع مطلوب');
    if (!committeeId) errors.push('اللجنة مطلوبة');
    else if (branchId && !committees.some(c => c.id === committeeId && c.branch_id === branchId)) {
      errors.push('اللجنة لا تتبع هذا الفرع');
    }
  }

  return { ok: errors.length === 0, errors };
}
