"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import styles from "./admin.module.css";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const result = await authClient.signIn.email({ email, password });
      if (result.error) {
        if (result.error.status >= 500) {
          setError(
            "Layanan login bermasalah. Periksa koneksi database atau konfigurasi server, lalu coba lagi.",
          );
          return;
        }
        setError("Email atau kata sandi tidak sesuai, atau akun tidak memiliki akses.");
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Login belum dapat diproses. Periksa koneksi lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className={styles.loginForm} onSubmit={submit}>
      {error && (
        <div className={styles.formAlert} role="alert">
          {error}
        </div>
      )}
      <label className={styles.fieldLabel} htmlFor="admin-email">
        Email admin
      </label>
      <input
        className={styles.input}
        id="admin-email"
        name="email"
        type="email"
        autoComplete="username"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
      />
      <label className={styles.fieldLabel} htmlFor="admin-password">
        Kata sandi
      </label>
      <input
        className={styles.input}
        id="admin-password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
      />
      <button className={styles.primaryButton} type="submit" disabled={submitting}>
        {submitting ? "Memeriksa..." : "Masuk ke dashboard"}
      </button>
    </form>
  );
}
