"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Banknote,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth-client";
import type { AdminRole } from "@/lib/admin-roles";
import { DwiTeknikLogo } from "../component/layout/DwiTeknikLogo";
import { AdminRoleProvider } from "./AdminRoleContext";
import styles from "./admin.module.css";

const navigation = [
  { href: "/admin", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/admin/inquiries", label: "Permintaan", icon: Inbox },
  { href: "/admin/products", label: "Katalog AC", icon: ImageIcon },
  { href: "/admin/transactions", label: "Transaksi", icon: Banknote },
];

export function AdminShell({
  children,
  email,
  name,
  role,
}: {
  children: ReactNode;
  email: string;
  name: string;
  role: AdminRole;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");

  async function logout() {
    setSigningOut(true);
    setError("");
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setError("Sesi belum dapat diakhiri. Silakan coba lagi.");
        return;
      }
      router.replace("/admin/login");
      router.refresh();
    } catch {
      setError("Sesi belum dapat diakhiri. Silakan coba lagi.");
    } finally {
      setSigningOut(false);
    }
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <AdminRoleProvider role={role}>
    <div className={styles.adminApp}>
      <aside
        className={`${styles.sidebar} ${menuOpen ? styles.sidebarOpen : ""}`}
        aria-label="Navigasi dashboard"
      >
        <Link className={styles.brand} href="/admin" onClick={closeMenu}>
          <DwiTeknikLogo className={styles.adminLogo} />
          <span>
            <strong>DWI TEKNIK</strong>
            <small>ADMIN WORKSPACE</small>
          </span>
        </Link>
        <div className={styles.navCaption}>OPERASIONAL</div>
        <nav className={styles.sideNav}>
          {navigation.map(({ href, label, icon: Icon }, index) => {
            const active =
              href === "/admin" ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`${styles.navItem} ${active ? styles.navItemActive : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={closeMenu}
              >
                <span className={styles.navIndex}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className={styles.sidebarFooter}>
          <div className={styles.adminAvatar} aria-hidden="true">
            {name.slice(0, 1).toUpperCase()}
          </div>
          <div className={styles.adminIdentity}>
            <strong>{name}</strong>
            <span>{email}</span>
          </div>
          <button
            className={styles.iconButton}
            type="button"
            title="Keluar"
            aria-label="Keluar dari dashboard"
            disabled={signingOut}
            onClick={logout}
          >
            <LogOut size={17} aria-hidden="true" />
          </button>
        </div>
      </aside>

      {menuOpen && (
        <button
          type="button"
          className={styles.scrim}
          aria-label="Tutup menu"
          onClick={closeMenu}
        />
      )}
      <div className={styles.adminMain}>
        <header className={styles.topbar}>
          <button
            className={`${styles.iconButton} ${styles.mobileMenuButton}`}
            type="button"
            aria-label={menuOpen ? "Tutup navigasi" : "Buka navigasi"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Link className={styles.topbarBrand} href="/admin">
            <DwiTeknikLogo className={styles.topbarLogo} />
            <span className={styles.topbarBrandCopy}>
              <strong>DWI TEKNIK</strong>
              <span>OPERATIONS WORKSPACE</span>
            </span>
          </Link>
          <div className={styles.topbarMeta}>
            <span>Internal operations</span>
            <strong>{name}</strong>
          </div>
          <button
            className={styles.logoutButton}
            type="button"
            disabled={signingOut}
            onClick={logout}
          >
            <LogOut size={16} aria-hidden="true" />
            {signingOut ? "Keluar..." : "Keluar"}
          </button>
        </header>
        {error && (
          <div className={styles.toastError} role="alert">
            {error}
          </div>
        )}
        <main className={styles.pageContent}>{children}</main>
      </div>
    </div>
    </AdminRoleProvider>
  );
}
