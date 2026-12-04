import { Suspense } from "react";
import { DwiTeknikLogo } from "../../component/layout/DwiTeknikLogo";
import { LoginForm } from "../LoginForm";
import styles from "../admin.module.css";

type AdminLoginPageProps = {
  searchParams: Promise<{ reason?: string }>;
};

async function LoginContent({ searchParams }: AdminLoginPageProps) {
  const { reason } = await searchParams;
  return (
    <LoginCard reason={reason} />
  );
}

function LoginCard({ reason }: { reason?: string }) {
  return (
    <main className={styles.loginPage}>
      <div className={styles.loginShell}>
        <section className={styles.loginStory}>
          <div className={styles.loginStoryEyebrow}>DWI / ADMIN</div>
          <h1>Operasional rapi.<br />Bisnis terkendali.</h1>
          <p>
            Satu ruang kerja untuk layanan AC, penjualan unit, sewa event, dan
            pembukuan internal.
          </p>
          <ol>
            <li>Layanan &amp; permintaan pelanggan</li>
            <li>Katalog AC baru dan second</li>
            <li>Sewa AC untuk event</li>
            <li>Pencatatan keuangan internal</li>
          </ol>
          <small>INTERNAL ONLY · AKSES TERBATAS</small>
        </section>
        <section className={styles.loginCard}>
          <div className={styles.loginBrand}>
            <DwiTeknikLogo className={styles.loginBrandLogo} />
            <div>
              <strong>Dwi Teknik</strong>
              <span>ADMIN WORKSPACE</span>
            </div>
          </div>
          <h2>Selamat datang kembali</h2>
          <p>Masuk untuk mengelola operasional Dwi Teknik.</p>
          {reason === "forbidden" && (
            <div className={styles.formAlert} role="alert">
              Akun ini belum memiliki akses admin.
            </div>
          )}
          <LoginForm />
          <div className={styles.loginFootnote}>
            Aman untuk tim internal. Tidak ada checkout atau pembayaran online.
          </div>
        </section>
      </div>
    </main>
  );
}

export default function AdminLoginPage(props: AdminLoginPageProps) {
  return (
    <Suspense
      fallback={
        <main className={styles.authLoading} aria-live="polite">
          Memuat halaman login...
        </main>
      }
    >
      <LoginContent {...props} />
    </Suspense>
  );
}
