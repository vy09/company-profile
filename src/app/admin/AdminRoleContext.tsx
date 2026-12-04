"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { AdminRole } from "@/lib/admin-roles";

const AdminRoleContext = createContext<AdminRole>("admin");

export function AdminRoleProvider({
  children,
  role,
}: {
  children: ReactNode;
  role: AdminRole;
}) {
  return (
    <AdminRoleContext.Provider value={role}>
      {children}
    </AdminRoleContext.Provider>
  );
}

export function useAdminRole() {
  return useContext(AdminRoleContext);
}
