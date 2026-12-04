export const ADMIN_ROLE = "admin" as const;
export const SUPER_ADMIN_ROLE = "super_admin" as const;

export type AdminRole = typeof ADMIN_ROLE | typeof SUPER_ADMIN_ROLE;

export function isAdminRole(role: string | null | undefined): role is AdminRole {
  return role === ADMIN_ROLE || role === SUPER_ADMIN_ROLE;
}
