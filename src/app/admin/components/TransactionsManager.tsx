"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, MoreHorizontal, Pencil, Ban, Printer, Copy, Check, MessageCircle } from "lucide-react";
import {
  adminApi,
  formatAdminDate,
  formatRupiah,
  type AdminInquiry,
  type AdminRevenueSummary,
  type AdminTransaction,
  type PageResult,
  type TransactionKind,
  type TransactionStatus,
} from "@/lib/admin-api";
import { DwiTeknikLogo } from "../../component/layout/DwiTeknikLogo";
import { AdminDialog } from "./AdminDialog";
import { useAdminRole } from "../AdminRoleContext";
import styles from "../admin.module.css";

const kindLabels: Record<TransactionKind, string> = {
  SERVICE_INCOME: "Pemasukan jasa AC",
  PRODUCT_SALE_INCOME: "Pemasukan penjualan AC",
  AC_PURCHASE_EXPENSE: "Pembelian/pengadaan AC",
  PARTS_PURCHASE_EXPENSE: "Pembelian sparepart",
  STORE_EXPENSE: "Pengeluaran toko/operasional",
};

const statusLabels: Record<TransactionStatus, string> = {
  RECORDED: "Dicatat",
  PAID: "Lunas",
  CANCELLED: "Dibatalkan",
};

const kinds: TransactionKind[] = [
  "SERVICE_INCOME",
  "PRODUCT_SALE_INCOME",
  "AC_PURCHASE_EXPENSE",
  "PARTS_PURCHASE_EXPENSE",
  "STORE_EXPENSE",
];
const statuses: TransactionStatus[] = ["RECORDED", "PAID", "CANCELLED"];

type TransactionDraft = {
  kind: TransactionKind;
  status: TransactionStatus;
  date: string;
  amount: string;
  method: string;
  description: string;
  internalNote: string;
  inquiryId: string;
};

const blankDraft = (): TransactionDraft => ({
  kind: "SERVICE_INCOME",
  status: "RECORDED",
  date: todayLocal(),
  amount: "",
  method: "",
  description: "",
  internalNote: "",
  inquiryId: "",
});

function todayLocal() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

export function TransactionsManager() {
  const role = useAdminRole();
  const isSuperAdmin = role === "super_admin";
  const availableKinds = kinds;
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<PageResult<AdminTransaction> | null>(null);
  const [summary, setSummary] = useState<AdminRevenueSummary | null>(null);
  const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
  const [draft, setDraft] = useState<TransactionDraft>(blankDraft);
  const [editing, setEditing] = useState<AdminTransaction | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<AdminTransaction | null>(null);
  const [invoiceTransaction, setInvoiceTransaction] =
    useState<AdminTransaction | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingInquiries, setLoadingInquiries] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page), pageSize: "10" });
    const summaryParams = new URLSearchParams();
    if (from) {
      params.set("from", from);
      summaryParams.set("from", from);
    }
    if (to) {
      params.set("to", to);
      summaryParams.set("to", to);
    }
    if (kind) params.set("kind", kind);
    if (status) params.set("status", status);
    const summaryQuery = summaryParams.toString();
    void Promise.resolve().then(async () => {
      if (!active) return;
      setLoading(true);
      setError("");
      try {
        const [transactions, revenue] = await Promise.all([
          adminApi<PageResult<AdminTransaction>>(
            `/api/admin/transactions?${params}`,
          ),
          adminApi<AdminRevenueSummary>(
            `/api/admin/revenue${summaryQuery ? `?${summaryQuery}` : ""}`,
          ),
        ]);
        if (!active) return;
        setResult(transactions);
        setSummary(revenue);
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Data transaksi dan rekap belum dapat dimuat.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [from, to, kind, status, page, reload]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setLoadingInquiries(true);
      try {
        const data = await adminApi<PageResult<AdminInquiry>>(
          "/api/admin/inquiries?transactionOptions=true&page=1&pageSize=100",
        );
        if (active) setInquiries(data.items);
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Pilihan inquiry terkait belum dapat dimuat.",
          );
        }
      } finally {
        if (active) setLoadingInquiries(false);
      }
    });
    return () => {
      active = false;
    };
  }, [reload]);

  function updateDraft<K extends keyof TransactionDraft>(
    key: K,
    value: TransactionDraft[K],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function beginEdit(transaction: AdminTransaction) {
    setEditing(transaction);
    setFormOpen(true);
    setDraft({
      kind: transaction.kind,
      status: transaction.status,
      date: transaction.occurredAt.slice(0, 10),
      amount: transaction.amount,
      method: transaction.method ?? "",
      description: transaction.description,
      internalNote: transaction.internalNote ?? "",
      inquiryId: transaction.inquiryId ?? "",
    });
    setMessage("");
    setError("");
  }

  function beginCreate() {
    setEditing(null);
    setFormOpen(true);
    setDraft(blankDraft());
    setMessage("");
    setError("");
  }

  async function submitTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const amount = Number(draft.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setError("Nominal harus berupa bilangan bulat Rupiah yang lebih besar dari 0.");
      return;
    }
    if (!editing && draft.inquiryId && !inquiries.some((item) => item.id === draft.inquiryId)) {
      setError("Inquiry terkait tidak tersedia. Muat ulang pilihan atau kosongkan relasi.");
      return;
    }
    if (
      editing &&
      editing.status !== "CANCELLED" &&
      draft.status === "CANCELLED"
    ) {
      cancelTransaction(editing);
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");
    try {
      if (editing) {
        await adminApi<AdminTransaction>(`/api/admin/transactions/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            status: draft.status,
            date: draft.date,
            amount,
            method: draft.method,
            description: draft.description,
            internalNote: draft.internalNote,
          }),
        });
        setMessage("Transaksi berhasil diperbarui.");
      } else {
        await adminApi<AdminTransaction>("/api/admin/transactions", {
          method: "POST",
          body: JSON.stringify({
            kind: draft.kind,
            status: draft.status,
            date: draft.date,
            amount,
            method: draft.method,
            description: draft.description,
            internalNote: draft.internalNote,
            inquiryId: draft.inquiryId || null,
          }),
        });
        setMessage("Transaksi aktual berhasil dicatat.");
        setDraft(blankDraft());
      }
      setEditing(null);
      setFormOpen(false);
      setReload((value) => value + 1);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Transaksi gagal disimpan.",
      );
    } finally {
      setSaving(false);
    }
  }

  function cancelTransaction(transaction: AdminTransaction) {
    if (busyId || transaction.status === "CANCELLED") return;
    setCancelTarget(transaction);
    setCancelReason("");
    setError("");
    setMessage("");
  }

  async function confirmCancelTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cancelTarget || busyId) return;
    const reason = cancelReason.trim();
    if (reason.length < 3) {
      setError("Alasan pembatalan minimal 3 karakter.");
      return;
    }

    const cancellationNote = `Alasan pembatalan: ${reason}`;
    const internalNote = [
      cancelTarget.internalNote?.trim(),
      cancellationNote,
    ].filter(Boolean).join("\n");
    if (internalNote.length > 4000) {
      setError("Catatan internal terlalu panjang untuk menyimpan alasan pembatalan.");
      return;
    }

    setBusyId(cancelTarget.id);
    setError("");
    try {
      await adminApi<AdminTransaction>(`/api/admin/transactions/${cancelTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "CANCELLED", internalNote }),
      });
      setMessage("Transaksi dibatalkan dan tidak akan masuk ke rekap.");
      if (editing?.id === cancelTarget.id) {
        setEditing(null);
        setFormOpen(false);
      }
      setCancelTarget(null);
      setReload((value) => value + 1);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Transaksi gagal dibatalkan.",
      );
    } finally {
      setBusyId("");
    }
  }

  const items = result?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((result?.total ?? 0) / 10));
  const summaryCards = [
    { label: "Pendapatan jasa AC", value: summary?.serviceIncome ?? "0", tone: "green" },
    { label: "Pendapatan penjualan AC", value: summary?.salesIncome ?? "0", tone: "blue" },
    { label: "Pembelian AC", value: summary?.acPurchases ?? "0", tone: "orange" },
    { label: "Pembelian sparepart", value: summary?.partsPurchases ?? "0", tone: "orange" },
    { label: "Pengeluaran toko", value: summary?.storeExpenses ?? "0", tone: "orange" },
    { label: "Total pengeluaran", value: summary?.totalExpenses ?? "0", tone: "orange" },
    { label: "Total pendapatan", value: summary?.totalIncome ?? "0", tone: "blue" },
    ...(isSuperAdmin
      ? [{ label: "Saldo bersih", value: summary?.netProfit ?? "0", tone: "green", featured: true }]
      : []),
  ];

  return (
    <div className={styles.dashboardPage}>
      <div className={styles.pageHeading}>
        <div>
          <div className={styles.eyebrow}>PEMBUKUAN OPERASIONAL</div>
          <h1>Transaksi & rekap</h1>
          <p>Catat transaksi aktual dan tinjau hasil perhitungan server.</p>
        </div>
        <button className={styles.primaryButton} type="button" onClick={beginCreate}>
          <Plus size={16} aria-hidden="true" />
          Catat transaksi
        </button>
      </div>

      {error && (
        <div className={styles.errorPanel} role="alert">
          <strong>Aksi transaksi gagal</strong>
          <span>{error}</span>
        </div>
      )}
      {message && <div className={styles.successBanner} role="status">{message}</div>}

      <section className={`${styles.panel} ${styles.revenueSummaryPanel}`}>
        <div className={styles.panelHeading}>
          <div>
            <h2>Rekap keuangan</h2>
            <p>Nominal dihitung server dari transaksi sah untuk rentang tanggal ini.</p>
          </div>
        </div>
        <div className={styles.periodFilter}>
          <label>
            <span>Dari</span>
            <input
              type="date"
              aria-label="Tanggal awal rekap"
              value={from}
              max={to || undefined}
              onChange={(event) => {
                setFrom(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <label>
            <span>Sampai</span>
            <input
              type="date"
              aria-label="Tanggal akhir rekap"
              value={to}
              min={from || undefined}
              onChange={(event) => {
                setTo(event.target.value);
                setPage(1);
              }}
            />
          </label>
        </div>
        <div className={styles.metricGrid}>
          {summaryCards.map((card) => (
            <article
              className={`${styles.metricCard} ${styles[`metric${card.tone}`]} ${
                card.featured ? styles.metricFeatured : ""
              }`}
              key={card.label}
              aria-busy={loading}
            >
              <span>{card.label}</span>
              <strong>{loading && !summary ? "Memuat..." : formatRupiah(card.value)}</strong>
            </article>
          ))}
        </div>
        <p className={styles.helperText}>
          Transaksi berstatus Dibatalkan tidak dihitung. Estimasi inquiry dan form WhatsApp bukan pendapatan aktual.
        </p>
      </section>

      <div className={styles.transactionLayout}>
        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <h2>Riwayat transaksi</h2>
              <p>{(result?.total ?? 0).toLocaleString("id-ID")} transaksi ditemukan</p>
            </div>
          </div>
          <div className={styles.filterBar}>
            <label className={styles.filterField}>
              <span>Jenis</span>
              <select
                className={styles.input}
                value={kind}
                onChange={(event) => {
                  setKind(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua jenis</option>
                {availableKinds.map((item) => (
                  <option key={item} value={item}>{kindLabels[item]}</option>
                ))}
              </select>
            </label>
            <label className={styles.filterField}>
              <span>Status</span>
              <select
                className={styles.input}
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua status</option>
                {statuses.map((item) => (
                  <option key={item} value={item}>{statusLabels[item]}</option>
                ))}
              </select>
            </label>
          </div>
          {loading && !result ? (
            <div className={styles.loadingPanel}>Memuat transaksi...</div>
          ) : items.length === 0 ? (
            <div className={styles.emptyPanel}>
              {loading ? "Memuat..." : "Belum ada transaksi yang cocok dengan filter."}
            </div>
          ) : (
            <>
              <div className={styles.tableScroll}>
                <table className={styles.dataTable}>
                  <thead>
                    <tr>
                      <th scope="col">Transaksi / tipe</th>
                      <th scope="col">Permintaan</th>
                      <th scope="col">Nominal</th>
                      <th scope="col">Status</th>
                      <th scope="col">Tanggal</th>
                      <th scope="col"><span className={styles.srOnly}>Aksi</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((transaction) => (
                      <tr key={transaction.id}>
                        <td data-label="Transaksi / tipe">
                          <strong>{transaction.description}</strong>
                          <small>
                            {transaction.id.slice(0, 8).toUpperCase()} · {kindLabels[transaction.kind]}
                          </small>
                        </td>
                        <td data-label="Permintaan">
                          {transaction.inquiry ? (
                            <>
                              <strong>{transaction.inquiry.name}</strong>
                              <small>{transaction.inquiry.id.slice(0, 8).toUpperCase()}</small>
                            </>
                          ) : "—"}
                        </td>
                        <td data-label="Nominal">
                          <strong>
                            {transaction.kind.includes("EXPENSE") ? "−" : ""}
                            {formatRupiah(transaction.amount)}
                          </strong>
                        </td>
                        <td data-label="Status">
                          <span className={`${styles.statusBadge} ${
                            transaction.status === "CANCELLED"
                              ? styles.statusCANCELLED
                              : transaction.status === "PAID"
                                ? styles.statusCOMPLETED
                                : styles.statusCONTACTED
                          }`}>
                            {statusLabels[transaction.status]}
                          </span>
                        </td>
                        <td data-label="Tanggal">{formatAdminDate(transaction.occurredAt)}</td>
                        <td data-label="Aksi">
                          {transaction.status !== "CANCELLED" && (
                            <span className={styles.tableActions}>
                              {(transaction.kind === "SERVICE_INCOME" ||
                                transaction.kind === "PRODUCT_SALE_INCOME") && (
                                <button
                                  className={styles.tableActionButton}
                                  type="button"
                                  aria-label={`Pratinjau invoice ${transaction.description}`}
                                  title="Pratinjau dan cetak invoice"
                                  onClick={() => setInvoiceTransaction(transaction)}
                                >
                                  <Printer size={15} aria-hidden="true" />
                                </button>
                              )}
                              <button
                                className={styles.tableActionButton}
                                type="button"
                                aria-label={`Edit transaksi ${transaction.description}`}
                                title="Edit transaksi"
                                onClick={() => beginEdit(transaction)}
                              >
                                <Pencil size={15} aria-hidden="true" />
                              </button>
                              <button
                                className={`${styles.tableActionButton} ${styles.tableActionDanger}`}
                                type="button"
                                aria-label={`Batalkan transaksi ${transaction.description}`}
                                title="Batalkan transaksi"
                                disabled={busyId === transaction.id}
                                onClick={() => cancelTransaction(transaction)}
                              >
                                {busyId === transaction.id
                                  ? <MoreHorizontal size={15} aria-hidden="true" />
                                  : <Ban size={15} aria-hidden="true" />}
                              </button>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className={styles.pagination}>
                <span>Halaman {page} dari {pageCount}</span>
                <div>
                  <button
                    className={styles.secondaryButton}
                    type="button"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                  >
                    Sebelumnya
                  </button>
                  <button
                    className={styles.secondaryButton}
                    type="button"
                    disabled={page >= pageCount || loading}
                    onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {formOpen && (
        <AdminDialog
          title={editing ? "Edit transaksi" : "Catat transaksi"}
          className={styles.transactionDialog}
          onClose={() => {
            if (!saving) setFormOpen(false);
          }}
        >
          <p className={styles.dialogDescription}>
            {editing
              ? `${editing.id.slice(0, 8).toUpperCase()} · Perbarui rincian transaksi.`
            : "Catat pemasukan, pembelian, atau pengeluaran operasional secara manual."}
          </p>
          <form className={styles.transactionForm} onSubmit={submitTransaction}>
            {!editing && (
              <label className={styles.filterField}>
                <span>Jenis transaksi *</span>
                <select
                  className={styles.input}
                  value={draft.kind}
                  onChange={(event) => updateDraft("kind", event.target.value as TransactionKind)}
                >
                  {availableKinds.map((item) => (
                    <option key={item} value={item}>{kindLabels[item]}</option>
                  ))}
                </select>
                <small className={styles.fieldHint}>
                  Pemasukan, pembelian, atau pengeluaran operasional toko.
                </small>
              </label>
            )}
            <label className={styles.filterField}>
              <span>Tanggal transaksi *</span>
              <input
                className={styles.input}
                type="date"
                value={draft.date}
                onChange={(event) => updateDraft("date", event.target.value)}
                required
              />
            </label>
            <label className={styles.filterField}>
              <span>Deskripsi *</span>
              <input
                className={styles.input}
                minLength={3}
                maxLength={300}
                placeholder="Contoh: Cuci AC 2 unit"
                value={draft.description}
                onChange={(event) => updateDraft("description", event.target.value)}
                required
              />
            </label>
            <label className={styles.filterField}>
              <span>Nominal (IDR) *</span>
              <input
                className={styles.input}
                type="number"
                min="1"
                max={Number.MAX_SAFE_INTEGER}
                step="1"
                inputMode="numeric"
                placeholder="Contoh: 450000"
                value={draft.amount}
                onChange={(event) => updateDraft("amount", event.target.value)}
                required
              />
              <small className={styles.fieldHint}>Masukkan nominal positif, jenis transaksi menentukan arah saldo.</small>
            </label>
            <label className={styles.filterField}>
              <span>Status *</span>
              <select
                className={styles.input}
                value={draft.status}
                onChange={(event) => updateDraft("status", event.target.value as TransactionStatus)}
              >
                {statuses.map((item) => (
                  <option key={item} value={item}>{statusLabels[item]}</option>
                ))}
              </select>
              <small className={styles.fieldHint}>Dicatat = recorded · Lunas = paid</small>
            </label>
            <label className={styles.filterField}>
              <span>Metode / keterangan singkat</span>
              <input
                className={styles.input}
                maxLength={80}
                value={draft.method}
                onChange={(event) => updateDraft("method", event.target.value)}
              />
            </label>
            {!editing && (
              <label className={styles.filterField}>
                <span>ID permintaan (opsional)</span>
                <select
                  className={styles.input}
                  value={draft.inquiryId}
                  onChange={(event) => updateDraft("inquiryId", event.target.value)}
                  disabled={loadingInquiries}
                >
                  <option value="">
                    {loadingInquiries ? "Memuat inquiry..." : "Tanpa inquiry terkait"}
                  </option>
                  {inquiries.map((inquiry) => (
                    <option key={inquiry.id} value={inquiry.id}>
                      {inquiry.id.slice(0, 8).toUpperCase()} · {inquiry.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className={`${styles.filterField} ${styles.formFull}`}>
              <span>Catatan internal</span>
              <textarea
                className={styles.textarea}
                rows={3}
                maxLength={4000}
                placeholder="Tambahkan keterangan untuk tim..."
                value={draft.internalNote}
                onChange={(event) => updateDraft("internalNote", event.target.value)}
              />
            </label>
            <div className={styles.dialogNotice}>
              <strong>Pencatatan internal saja</strong>
              <span>
                Tidak memproses pembayaran. Transaksi berstatus Dibatalkan tidak
                dihitung. Estimasi inquiry dan form WhatsApp bukan pendapatan
                aktual.
              </span>
            </div>
            <div className={`${styles.dialogActions} ${styles.formFull}`}>
              <button className={styles.primaryButton} type="submit" disabled={saving}>
                {saving ? "Menyimpan..." : editing ? "Simpan perubahan" : "Simpan transaksi"}
              </button>
              <button
                className={styles.secondaryButton}
                type="button"
                disabled={saving}
                onClick={() => setFormOpen(false)}
              >
                Batal
              </button>
            </div>
          </form>
        </AdminDialog>
      )}

      {cancelTarget && (
        <AdminDialog
          title="Batalkan transaksi"
          className={styles.cancelDialog}
          onClose={() => {
            if (!busyId) setCancelTarget(null);
          }}
        >
          <p className={styles.dialogDescription}>
            {cancelTarget.id.slice(0, 8).toUpperCase()} · {formatRupiah(cancelTarget.amount)}
          </p>
          <div className={styles.dialogWarning}>
            <strong>Catatan tidak akan dihapus</strong>
            <span>Status transaksi menjadi dibatalkan dan nominal dikeluarkan dari rekap, tetapi riwayat tetap tersimpan.</span>
          </div>
          {error && <div className={styles.formAlert} role="alert">{error}</div>}
          <form className={styles.cancelForm} onSubmit={confirmCancelTransaction}>
            <label className={styles.filterField}>
              <span>Alasan pembatalan *</span>
              <textarea
                className={styles.textarea}
                rows={3}
                minLength={3}
                maxLength={1000}
                placeholder="Contoh: Catatan ganda atau layanan dibatalkan"
                value={cancelReason}
                onChange={(event) => setCancelReason(event.target.value)}
                required
              />
            </label>
            <div className={styles.dialogActions}>
              <button
                className={styles.secondaryButton}
                type="button"
                disabled={Boolean(busyId)}
                onClick={() => setCancelTarget(null)}
              >
                Kembali
              </button>
              <button className={styles.dangerButton} type="submit" disabled={Boolean(busyId)}>
                {busyId ? "Membatalkan..." : "Ya, batalkan transaksi"}
              </button>
            </div>
          </form>
        </AdminDialog>
      )}

      {invoiceTransaction && (
        <AdminDialog
          title="Pratinjau invoice"
          className={styles.invoiceDialog}
          onClose={() => setInvoiceTransaction(null)}
        >
          <TransactionInvoice
            key={invoiceTransaction.id}
            transaction={invoiceTransaction}
          />
          <div className={`${styles.dialogActions} ${styles.invoiceActions}`}>
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={() => setInvoiceTransaction(null)}
            >
              Tutup
            </button>
          </div>
        </AdminDialog>
      )}
    </div>
  );
}

function TransactionInvoice({
  transaction,
}: {
  transaction: AdminTransaction;
}) {
  const isService = transaction.kind === "SERVICE_INCOME";
  const inquiry = transaction.inquiry;
  const productDetails = transaction.product
    ? `${transaction.product.brand} ${transaction.product.model} · SKU ${transaction.product.sku}`
    : inquiry?.productNameSnapshot;
  const serviceQuantityUnit =
    inquiry?.serviceNeed === "Bobok Tembok per Meter"
      ? "meter"
      : inquiry?.serviceNeed === "Las Sambungan Pipa Freon per Titik"
        ? "titik"
        : "unit";
  const serviceDetails = [
    inquiry?.serviceNeed,
    inquiry?.acType,
    inquiry?.capacity ? `${inquiry.capacity} PK` : null,
    inquiry?.units ? `${inquiry.units} ${serviceQuantityUnit}` : null,
  ].filter(Boolean);
  const detail = isService
    ? serviceDetails.join(" · ")
    : productDetails ?? "";
  const customerName = inquiry?.name ?? "Pelanggan tidak dicantumkan";
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([
    {
      id: 1,
      description: detail
        ? `${transaction.description} · ${detail}`
        : transaction.description,
      quantity: "1",
      unit: "transaksi",
      unitPrice: transaction.amount,
    },
  ]);
  const [nextLineItemId, setNextLineItemId] = useState(2);
  const [includeWarranty, setIncludeWarranty] = useState(true);
  const [warrantyDays, setWarrantyDays] = useState("30");
  const [copiedSummary, setCopiedSummary] = useState(false);
  const parsedWarrantyDays = Number(warrantyDays);
  const validWarrantyDays =
    Number.isInteger(parsedWarrantyDays) &&
    parsedWarrantyDays > 0 &&
    parsedWarrantyDays <= 365
      ? parsedWarrantyDays
      : 30;
  const warrantyEndDate = addDaysToIso(transaction.occurredAt, validWarrantyDays);
  const lineTotals = lineItems.map(calculateInvoiceLineTotal);
  const hasInvalidLineItems = lineItems.some(
    (item, index) =>
      !item.description.trim() ||
      !item.unit.trim() ||
      lineTotals[index] === null,
  );
  const subtotal = lineTotals.reduce<bigint>(
    (total, lineTotal) =>
      lineTotal === null ? total : total + lineTotal,
    BigInt(0),
  );

  function updateLineItem(
    id: number,
    field: keyof Omit<InvoiceLineItem, "id">,
    value: string,
  ) {
    setLineItems((items) =>
      items.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
  }

  function printInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (hasInvalidLineItems) return;
    window.print();
  }

  return (
    <form className={styles.invoiceComposer} onSubmit={printInvoice}>
      <section className={styles.invoiceEditor} aria-label="Rincian invoice">
        <p>
          Deskripsi pekerjaan atau item dapat disesuaikan. Ubah jumlah, unit,
          dan harga per baris; subtotal dihitung otomatis. Rincian ini hanya
          untuk cetakan dan tidak mengubah catatan transaksi.
        </p>
        <div className={styles.invoiceEditorRows}>
          {lineItems.map((item, index) => (
            <div className={styles.invoiceEditorRow} key={item.id}>
              <label className={styles.invoiceEditorDescription}>
                <span>Pekerjaan / item {index + 1}</span>
                <input
                  type="text"
                  value={item.description}
                  maxLength={500}
                  required
                  onChange={(event) =>
                    updateLineItem(item.id, "description", event.target.value)
                  }
                />
              </label>
              <label className={styles.invoiceEditorField}>
                <span>Qty</span>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]+([.,][0-9]{1,2})?"
                  value={item.quantity}
                  maxLength={12}
                  required
                  onChange={(event) =>
                    updateLineItem(item.id, "quantity", event.target.value)
                  }
                />
              </label>
              <label className={styles.invoiceEditorField}>
                <span>Unit</span>
                <input
                  type="text"
                  value={item.unit}
                  maxLength={24}
                  required
                  onChange={(event) =>
                    updateLineItem(item.id, "unit", event.target.value)
                  }
                />
              </label>
              <label className={styles.invoiceEditorField}>
                <span>Harga/unit</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]+"
                  value={item.unitPrice}
                  maxLength={20}
                  required
                  onChange={(event) =>
                    updateLineItem(item.id, "unitPrice", event.target.value)
                  }
                />
              </label>
              <button
                className={styles.invoiceRemoveButton}
                type="button"
                aria-label={`Hapus rincian ${index + 1}`}
                disabled={lineItems.length === 1}
                onClick={() =>
                  setLineItems((items) =>
                    items.filter((lineItem) => lineItem.id !== item.id),
                  )
                }
              >
                Hapus
              </button>
            </div>
          ))}
        </div>
        <button
          className={styles.invoiceAddButton}
          type="button"
          onClick={() => {
            setLineItems((items) => [
              ...items,
              {
                id: nextLineItemId,
                description: "",
                quantity: "1",
                unit: "unit",
                unitPrice: "",
              },
            ]);
            setNextLineItemId((id) => id + 1);
          }}
        >
          <Plus size={14} aria-hidden="true" />
          Tambah baris rincian
        </button>
        <div className={styles.invoiceWarrantyToggle}>
          <label>
            <input
              type="checkbox"
              checked={includeWarranty}
              onChange={(event) => setIncludeWarranty(event.target.checked)}
            />
            <span>Sertakan Kartu Garansi</span>
          </label>
          {includeWarranty && (
            <label>
              <span>Masa berlaku (hari):</span>
              <input
                className={styles.invoiceWarrantyDays}
                type="number"
                min={1}
                max={365}
                value={warrantyDays}
                onChange={(event) => setWarrantyDays(event.target.value)}
              />
            </label>
          )}
        </div>
        {hasInvalidLineItems && (
          <p className={styles.invoiceEditorAlert} role="alert">
            Lengkapi deskripsi, jumlah, unit, dan harga yang valid sebelum
            mencetak.
          </p>
        )}
      </section>

      <article className={styles.invoicePrintRoot}>
      <header className={styles.invoiceHeader}>
        <DwiTeknikLogo className={styles.invoiceLogo} />
        <div className={styles.invoiceTitle}>
          <h1>INVOICE</h1>
        </div>
      </header>

      <section className={styles.invoiceInfoGrid} aria-label="Informasi invoice">
        <div className={styles.invoiceInfoColumn}>
          <div>
            <span>No. invoice</span>
            <b>:</b>
            <strong>{transaction.id.toUpperCase()}</strong>
          </div>
          <div>
            <span>Tanggal</span>
            <b>:</b>
            <strong>{formatAdminDate(transaction.occurredAt)}</strong>
          </div>
          <div>
            <span>Metode</span>
            <b>:</b>
            <strong>{transaction.method || "—"}</strong>
          </div>
        </div>
        <div className={styles.invoiceInfoColumn}>
          <div>
            <span>Kepada</span>
            <b>:</b>
            <strong>{customerName}</strong>
          </div>
          <div>
            <span>Telepon</span>
            <b>:</b>
            <strong>{inquiry?.phone ?? "—"}</strong>
          </div>
          <div>
            <span>Area</span>
            <b>:</b>
            <strong>{inquiry?.area ?? "—"}</strong>
          </div>
          <div>
            <span>Ref. permintaan</span>
            <b>:</b>
            <strong>{transaction.inquiryId?.slice(0, 8).toUpperCase() ?? "—"}</strong>
          </div>
        </div>
      </section>

      <p className={styles.invoiceIntro}>
        Yth. {customerName},
        <br />
        Berikut rincian tagihan untuk transaksi berikut.
      </p>

      <div className={styles.invoiceTableWrap}>
        <table className={styles.invoiceTable}>
          <thead>
            <tr>
              <th scope="col">No.</th>
              <th scope="col">Pekerjaan / item</th>
              <th scope="col">Qty</th>
              <th scope="col">Unit</th>
              <th scope="col">Harga/unit</th>
              <th scope="col">Total harga</th>
            </tr>
          </thead>
          <tbody>
            {lineItems.map((item, index) => {
              const lineTotal = lineTotals[index];
              return (
                <tr key={item.id}>
                  <td>{index + 1}</td>
                  <td>
                    <strong>{item.description}</strong>
                  </td>
                  <td>{item.quantity}</td>
                  <td>{item.unit}</td>
                  <td>
                    {/^\d+$/.test(item.unitPrice)
                      ? formatRupiah(item.unitPrice)
                      : "—"}
                  </td>
                  <td>
                    {lineTotal === null ? "—" : formatRupiah(lineTotal)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={5}>Subtotal</th>
              <td>
                {hasInvalidLineItems ? "—" : formatRupiah(subtotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <section className={styles.invoicePaymentSummary}>
        <div className={styles.invoicePayment}>
          <strong>Informasi pembayaran</strong>
          <span>Silakan transfer ke nomor rekening berikut:</span>
          <strong className={styles.invoiceAccountNumber}>5730395576</strong>
          <small>Cantumkan nomor invoice sebagai keterangan transfer.</small>
        </div>
        <div className={styles.invoiceTotals}>
          <span>Total tagihan</span>
          <strong>
            {hasInvalidLineItems ? "—" : formatRupiah(subtotal)}
          </strong>
        </div>
      </section>

      {includeWarranty && (
        <section className={styles.invoiceWarranty} aria-label="Kartu garansi">
          <strong>KARTU GARANSI RESMI ({validWarrantyDays} HARI)</strong>
          <span>
            Berlaku mulai {formatAdminDate(transaction.occurredAt)} s.d.{" "}
            <strong>{formatAdminDate(warrantyEndDate)}</strong>
          </span>
          <small>
            Garansi mencakup perbaikan ulang atas keluhan yang sama pada unit
            atau pengerjaan yang tercantum di invoice ini (tidak berlaku untuk
            kerusakan akibat kelistrikan eksternal/bencana).
          </small>
        </section>
      )}

      <footer className={styles.invoiceFooter}>
        <div className={styles.invoiceThanks}>
          <strong>Terima kasih atas kepercayaan Anda kepada Dwi Teknik.</strong>
          <span>Untuk informasi lebih lanjut, silakan hubungi tim kami.</span>
        </div>
        <div className={styles.invoiceSignature}>
          <span>Hormat kami,</span>
          <span className={styles.invoiceSignatureSpace} aria-hidden="true" />
          <strong>DWI TEKNIK</strong>
        </div>
      </footer>
      </article>

      <div className={styles.invoiceEditorActions}>
        <button
          className={styles.secondaryButton}
          type="button"
          disabled={hasInvalidLineItems}
          onClick={async () => {
            const text = buildWhatsAppInvoiceSummary({
              transaction,
              customerName,
              lineItems,
              lineTotals,
              subtotal,
              includeWarranty,
              warrantyDays: validWarrantyDays,
              warrantyEndDate,
            });
            try {
              await navigator.clipboard.writeText(text);
              setCopiedSummary(true);
              window.setTimeout(() => setCopiedSummary(false), 2500);
            } catch {
              // Abaikan jika clipboard diblokir browser
            }
          }}
        >
          {copiedSummary ? (
            <Check size={15} aria-hidden="true" />
          ) : (
            <Copy size={15} aria-hidden="true" />
          )}
          {copiedSummary ? "Ringkasan WA tersalin" : "Salin ringkasan WA"}
        </button>
        {inquiry?.phone && formatWhatsAppPhone(inquiry.phone) && (
          <a
            className={styles.secondaryButton}
            href={`https://wa.me/${formatWhatsAppPhone(inquiry.phone)}?text=${encodeURIComponent(
              buildWhatsAppInvoiceSummary({
                transaction,
                customerName,
                lineItems,
                lineTotals,
                subtotal,
                includeWarranty,
                warrantyDays: validWarrantyDays,
                warrantyEndDate,
              }),
            )}`}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={15} aria-hidden="true" />
            Kirim ke WA pelanggan
          </a>
        )}
        <button
          className={styles.primaryButton}
          type="submit"
          disabled={hasInvalidLineItems}
        >
          <Printer size={15} aria-hidden="true" />
          Cetak / Simpan PDF · 9,5 × 11 inci
        </button>
      </div>
    </form>
  );
}

function addDaysToIso(isoDate: string, days: number): string {
  const date = new Date(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString();
}

function formatWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  return digits;
}

function buildWhatsAppInvoiceSummary({
  transaction,
  customerName,
  lineItems,
  lineTotals,
  subtotal,
  includeWarranty,
  warrantyDays,
  warrantyEndDate,
}: {
  transaction: AdminTransaction;
  customerName: string;
  lineItems: InvoiceLineItem[];
  lineTotals: (bigint | null)[];
  subtotal: bigint;
  includeWarranty: boolean;
  warrantyDays: number;
  warrantyEndDate: string;
}): string {
  const lines = [
    `*NOTA & INVOICE — DWI TEKNIK*`,
    `No. Invoice: ${transaction.id.slice(0, 8).toUpperCase()}`,
    `Tanggal: ${formatAdminDate(transaction.occurredAt)}`,
    `Kepada: ${customerName}`,
    ``,
    `*Rincian:*`,
    ...lineItems.map((item, idx) => {
      const total = lineTotals[idx];
      return `${idx + 1}. ${item.description} (${item.quantity} ${item.unit}) — ${total === null ? "-" : formatRupiah(total)}`;
    }),
    ``,
    `*Total: ${formatRupiah(subtotal)}*`,
  ];

  if (includeWarranty) {
    lines.push(
      ``,
      `*Garansi Resmi ${warrantyDays} Hari*`,
      `Berlaku s.d. ${formatAdminDate(warrantyEndDate)}`,
    );
  }

  lines.push(``, `Terima kasih atas kepercayaan Anda kepada Dwi Teknik.`);
  return lines.join("\n");
}

type InvoiceLineItem = {
  id: number;
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
};

function calculateInvoiceLineTotal(item: InvoiceLineItem): bigint | null {
  const quantityMatch = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(item.quantity.trim());
  const unitPrice = item.unitPrice.trim();
  if (!quantityMatch || !/^\d+$/.test(unitPrice)) return null;

  const quantityHundredths =
    BigInt(quantityMatch[1]) * BigInt(100) +
    BigInt((quantityMatch[2] ?? "").padEnd(2, "0") || "0");
  if (quantityHundredths === BigInt(0)) return null;

  return (
    (quantityHundredths * BigInt(unitPrice) + BigInt(50)) /
    BigInt(100)
  );
}
