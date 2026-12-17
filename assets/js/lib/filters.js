// Pure filtering for the members directory (branch/committee come joined).
export function filterMembers(members, { needle = '', branchName = '', committeeCode = '', role = '', status = '' } = {}) {
  const n = needle.trim();
  return members.filter((m) =>
    (!n || m.full_name.includes(n))
    && (!branchName || m.branches?.name === branchName)
    && (!committeeCode || m.committees?.code === committeeCode)
    && (!role || m.role === role)
    && (!status || m.status === status)
  );
}
