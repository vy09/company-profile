import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { AdminShell } from "../AdminShell";
import { requireAdminPage } from "@/lib/admin-session";
import styles from "../admin.module.css";

async function ProtectedDashboard({
  children,
}: {
  children: ReactNode;
}) {
  await connection();
  const admin = await requireAdminPage();
  return (
    <AdminShell email={admin.email} name={admin.name} role={admin.role}>
      {children}
    </AdminShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <main className={styles.authLoading} aria-live="polite">
          Memeriksa akses admin...
        </main>
      }
    >
      <ProtectedDashboard>{children}</ProtectedDashboard>
    </Suspense>
  );
}
