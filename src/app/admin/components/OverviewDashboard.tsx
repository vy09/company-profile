"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  adminApi,
  formatAdminDate,
  formatRupiah,
  type AdminInquiry,
  type AdminRevenueSummary,
  type AdminTransaction,
  type PageResult,
} from "@/lib/admin-api";
import { useAdminRole } from "../AdminRoleContext";
import styles from "../admin.module.css";

const inquiryStatusLabels: Record<string, string> = {
  NEW: "Baru",
  CONTACTED: "Dihubungi",
  CONFIRMED: "Dikonfirmasi",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

const transactionKindLabels: Record<string, string> = {
  SERVICE_INCOME: "Jasa AC",
  PRODUCT_SALE_INCOME: "Penjualan AC",
  AC_PURCHASE_EXPENSE: "Pembelian AC",
  PARTS_PURCHASE_EXPENSE: "Pembelian sparepart",
  STORE_EXPENSE: "Pengeluaran toko",
};

export function OverviewDashboard() {
  const role = useAdminRole();
  const isSuperAdmin = role === "super_admin";
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [summary, setSummary] = useState<AdminRevenueSummary | null>(null);
  const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
  const [transactions, setTransactions] = useState<AdminTransaction[]>([]);
  const [newCount, setNewCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const query = params.toString();
    const inquiryParams = new URLSearchParams({
      page: "1",
      pageSize: "5",
    });
    const newInquiryParams = new URLSearchParams({ page: "1", pageSize: "1" });
    newInquiryParams.set("status", "NEW");
    if (from) newInquiryParams.set("from", from);
    if (to) newInquiryParams.set("to", to);

    void Promise.resolve().then(async () => {
      if (!active) return;
      setLoading(true);
      setError("");
      try {
        const [revenue, inquiryResult, openResult, transactionResult] =
          await Promise.all([
            adminApi<AdminRevenueSummary>(
              `/api/admin/revenue${query ? `?${query}` : ""}`,
            ),
            adminApi<PageResult<AdminInquiry>>(
              `/api/admin/inquiries?${inquiryParams.toString()}`,
            ),
            adminApi<PageResult<AdminInquiry>>(
              `/api/admin/inquiries?${newInquiryParams.toString()}`,
            ),
            adminApi<PageResult<AdminTransaction>>(
              `/api/admin/transactions?page=1&pageSize=5${query ? `&${query}` : ""}`,
            ),
          ]);
        if (!active) return;
        setSummary(revenue);
        setInquiries(inquiryResult.items);
        setNewCount(openResult.total);
        setTransactions(transactionResult.items);
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Data ringkasan belum dapat dimuat.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [from, to]);

  const metrics = [
    {
      label: "Inquiry baru",
      value: newCount.toLocaleString("id-ID"),
      tone: "green",
    },
    { label: "Pendapatan jasa", value: formatRupiah(summary?.serviceIncome ?? "0"), tone: "blue" },
    { label: "Penjualan AC", value: formatRupiah(summary?.salesIncome ?? "0"), tone: "green" },
    { label: "Pembelian AC", value: formatRupiah(summary?.acPurchases ?? "0"), tone: "orange" },
    { label: "Pembelian sparepart", value: formatRupiah(summary?.partsPurchases ?? "0"), tone: "orange" },
    { label: "Pengeluaran toko", value: formatRupiah(summary?.storeExpenses ?? "0"), tone: "orange" },
    { label: "Total pengeluaran", value: formatRupiah(summary?.totalExpenses ?? "0"), tone: "orange" },
    ...(isSuperAdmin
      ? [
          { label: "Saldo bersih", value: formatRupiah(summary?.netProfit ?? "0"), tone: "green", featured: true },
        ]
      : []),
  ];

  return (
    <div className={styles.dashboardPage}>
      <div className={styles.pageHeading}>
        <div>
          <div className={styles.eyebrow}>PUSAT KENDALI</div>
          <h1>Ringkasan</h1>
          <p>Pantau permintaan pelanggan dan transaksi aktual Dwi Teknik.</p>
        </div>
        <div className={styles.periodFilter}>
          <label>
            <span>Dari</span>
            <input
              aria-label="Tanggal awal ringkasan"
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label>
            <span>Sampai</span>
            <input
              aria-label="Tanggal akhir ringkasan"
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
        </div>
      </div>

      {error && (
        <div className={styles.errorPanel} role="alert">
          <strong>Ringkasan gagal dimuat</strong>
          <span>{error}</span>
        </div>
      )}

      <section className={styles.metricGrid} aria-label="Metrik utama">
        {metrics.map((metric) => (
          <article
            className={`${styles.metricCard} ${styles[`metric${metric.tone}`]} ${
              metric.featured ? styles.metricFeatured : ""
            }`}
            key={metric.label}
            aria-busy={loading}
          >
            <span>{metric.label}</span>
            <strong>{loading && !summary ? "Memuat..." : metric.value}</strong>
            {metric.label !== "Inquiry baru" && (
              <small>Transaksi aktual, tidak termasuk transaksi dibatalkan</small>
            )}
          </article>
        ))}
      </section>
      <p className={styles.helperText}>
        Angka keuangan dihitung server dari transaksi aktual. Estimasi inquiry dan form WhatsApp bukan pendapatan aktual.
      </p>

      <div className={styles.overviewColumns}>
        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <h2>Inquiry terbaru</h2>
              <p>
                {newCount}{" "}
                permintaan berstatus baru perlu ditindaklanjuti
              </p>
            </div>
            <Link className={styles.textLink} href="/admin/inquiries">
              Lihat semua
            </Link>
          </div>
          {loading && inquiries.length === 0 ? (
            <div className={styles.loadingPanel}>Memuat inquiry...</div>
          ) : inquiries.length === 0 ? (
            <div className={styles.emptyPanel}>Belum ada inquiry yang masuk.</div>
          ) : (
            <div className={styles.activityList}>
              {inquiries.map((inquiry) => (
                <Link
                  className={styles.activityRow}
                  href="/admin/inquiries"
                  key={inquiry.id}
                >
                  <span className={styles.activityAvatar}>
                    {inquiry.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className={styles.activityMain}>
                    <strong>{inquiry.name}</strong>
                    <small>
                      {inquiry.type.toLowerCase()} · {inquiry.area}
                    </small>
                  </span>
                  <span className={`${styles.statusBadge} ${styles[`status${inquiry.status}`]}`}>
                    {inquiryStatusLabels[inquiry.status]}
                  </span>
                  <time>{formatAdminDate(inquiry.createdAt)}</time>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <h2>Transaksi terbaru</h2>
              <p>Aktivitas pembukuan operasional</p>
            </div>
            <Link className={styles.textLink} href="/admin/transactions">
              Lihat semua
            </Link>
          </div>
          {loading && transactions.length === 0 ? (
            <div className={styles.loadingPanel}>Memuat transaksi...</div>
          ) : transactions.length === 0 ? (
            <div className={styles.emptyPanel}>Belum ada transaksi yang dicatat.</div>
          ) : (
            <div className={styles.activityList}>
              {transactions.map((transaction) => (
                <div className={styles.activityRow} key={transaction.id}>
                  <span className={styles.transactionMark} aria-hidden="true">
                    {transaction.kind.includes("EXPENSE") ? "−" : "+"}
                  </span>
                  <span className={styles.activityMain}>
                    <strong>{transaction.description}</strong>
                    <small>{transactionKindLabels[transaction.kind]}</small>
                  </span>
                  <span
                    className={`${styles.statusBadge} ${
                      transaction.status === "CANCELLED"
                        ? styles.statusCANCELLED
                        : styles.statusCOMPLETED
                    }`}
                  >
                    {transaction.status === "CANCELLED" ? "Dibatalkan" : transaction.status === "PAID" ? "Lunas" : "Dicatat"}
                  </span>
                  <time>{formatAdminDate(transaction.occurredAt)}</time>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
