"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ChevronRight } from "lucide-react";
import {
  adminApi,
  formatAdminDate,
  type AdminInquiry,
  type InquiryStatus,
  type InquiryType,
  type PageResult,
} from "@/lib/admin-api";
import { AdminDialog } from "./AdminDialog";
import styles from "../admin.module.css";

const statusLabels: Record<InquiryStatus, string> = {
  NEW: "Baru",
  CONTACTED: "Dihubungi",
  CONFIRMED: "Dikonfirmasi",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

const typeLabels: Record<InquiryType, string> = {
  SERVICE: "Servis AC",
  PRODUCT: "Produk AC",
  RENTAL: "Sewa acara",
};

const statuses: InquiryStatus[] = [
  "NEW",
  "CONTACTED",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
];
const emptyInquiries: AdminInquiry[] = [];

export function InquiriesManager() {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<PageResult<AdminInquiry> | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [detailOpen, setDetailOpen] = useState(false);
  const [draftInquiryId, setDraftInquiryId] = useState("");
  const [statusDraftValue, setStatusDraftValue] = useState<InquiryStatus>("NEW");
  const [noteDraftValue, setNoteDraftValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page), pageSize: "10" });
    if (search.trim()) params.set("search", search.trim());
    if (type) params.set("type", type);
    if (status) params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);

    void Promise.resolve().then(async () => {
      if (!active) return;
      setLoading(true);
      setError("");
      try {
        const data = await adminApi<PageResult<AdminInquiry>>(
          `/api/admin/inquiries?${params}`,
        );
        if (active) setResult(data);
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Inquiry belum dapat dimuat.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [search, type, status, from, to, page, reload]);

  const items = result?.items ?? emptyInquiries;
  const selected =
    items.find((item) => item.id === selectedId) ?? items[0] ?? null;
  const statusDraft =
    selected && draftInquiryId === selected.id
      ? statusDraftValue
      : selected?.status ?? "NEW";
  const noteDraft =
    selected && draftInquiryId === selected.id
      ? noteDraftValue
      : selected?.internalNote ?? "";

  function chooseInquiry(inquiry: AdminInquiry) {
    setSelectedId(inquiry.id);
    setDetailOpen(true);
    setDraftInquiryId(inquiry.id);
    setStatusDraftValue(inquiry.status);
    setNoteDraftValue(inquiry.internalNote ?? "");
    setConfirmDelete(false);
    setError("");
    setMessage("");
    setNotice("");
  }

  async function saveInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await adminApi<AdminInquiry>(`/api/admin/inquiries/${selected.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: statusDraft, internalNote: noteDraft }),
      });
      setMessage("Inquiry berhasil diperbarui.");
      setReload((value) => value + 1);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Perubahan inquiry gagal disimpan.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteSelectedInquiry() {
    if (!selected || deleting) return;
    setDeleting(true);
    setError("");
    try {
      await adminApi<{ id: string; deleted: boolean }>(
        `/api/admin/inquiries/${selected.id}`,
        { method: "DELETE" },
      );
      setConfirmDelete(false);
      setDetailOpen(false);
      setSelectedId("");
      setMessage("");
      setNotice(
        "Permintaan dihapus. Transaksi terkait tetap tersimpan tanpa tautan ID permintaan.",
      );
      setReload((value) => value + 1);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Permintaan gagal dihapus.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const pageCount = Math.max(1, Math.ceil((result?.total ?? 0) / 10));
  const phoneDigits = selected?.phone.replace(/\D/g, "") ?? "";

  return (
    <div className={styles.dashboardPage}>
      <div className={styles.pageHeading}>
        <div>
          <div className={styles.eyebrow}>LAYANAN PELANGGAN</div>
          <h1>Inquiry masuk</h1>
          <p>Cari permintaan pelanggan, perbarui status, dan catat tindak lanjut internal.</p>
        </div>
      </div>

      {notice && <div className={styles.successBanner} role="status">{notice}</div>}

      <section className={styles.panel}>
        <div className={styles.filterBar}>
          <label className={styles.searchField}>
            <span>Cari</span>
            <input
              aria-label="Cari inquiry"
              className={styles.input}
              type="search"
              placeholder="Nama, kontak, area, atau permintaan"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className={styles.filterField}>
            <span>Tipe</span>
            <select
              className={styles.input}
              value={type}
              onChange={(event) => {
                setType(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua tipe</option>
              <option value="SERVICE">Servis AC</option>
              <option value="PRODUCT">Produk AC</option>
              <option value="RENTAL">Sewa acara</option>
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
                <option key={item} value={item}>
                  {statusLabels[item]}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.filterField}>
            <span>Dari</span>
            <input
              className={styles.input}
              aria-label="Tanggal awal inquiry"
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) => {
                setFrom(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className={styles.filterField}>
            <span>Sampai</span>
            <input
              className={styles.input}
              aria-label="Tanggal akhir inquiry"
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => {
                setTo(event.target.value);
                setPage(1);
              }}
            />
          </label>
        </div>
      </section>

      {error && (
        <div className={styles.errorPanel} role="alert">
          <strong>Inquiry tidak dapat diproses</strong>
          <span>{error}</span>
        </div>
      )}

      <div className={styles.inquiryLayout}>
        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <h2>Semua permintaan</h2>
              <p>{(result?.total ?? 0).toLocaleString("id-ID")} inquiry</p>
            </div>
          </div>
          {loading && !result ? (
            <div className={styles.loadingPanel}>Memuat inquiry...</div>
          ) : items.length === 0 ? (
            <div className={styles.emptyPanel}>
              {loading ? "Memuat..." : "Tidak ada inquiry yang cocok dengan filter."}
            </div>
          ) : (
            <>
              <div className={styles.inquiryTableHeader} aria-hidden="true">
                <span>ID / pelanggan</span>
                <span>Tipe / kebutuhan</span>
                <span>Status</span>
                <span>Diterima</span>
                <span />
              </div>
              <div className={styles.inquiryList}>
                {items.map((inquiry) => (
                  <button
                    className={`${styles.inquiryItem} ${
                      selectedId === inquiry.id ? styles.inquiryItemSelected : ""
                    }`}
                    key={inquiry.id}
                    type="button"
                    aria-label={`Lihat permintaan ${inquiry.name}`}
                    onClick={() => chooseInquiry(inquiry)}
                  >
                    <span className={styles.inquiryCustomer}>
                      <strong>{inquiry.name}</strong>
                      <small>{inquiry.id.slice(0, 8).toUpperCase()}</small>
                    </span>
                    <span className={styles.inquiryNeed}>
                      <strong>{typeLabels[inquiry.type]}</strong>
                      <small>{inquiry.area}</small>
                    </span>
                    <span className={styles.inquiryStatus}>
                      <span className={`${styles.statusBadge} ${styles[`status${inquiry.status}`]}`}>
                        {statusLabels[inquiry.status]}
                      </span>
                    </span>
                    <time className={styles.inquiryDate}>
                      {formatAdminDate(inquiry.createdAt)}
                    </time>
                    <ChevronRight className={styles.inquiryArrow} size={17} aria-hidden="true" />
                  </button>
                ))}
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

        {detailOpen && selected && (
          <AdminDialog
            title={`Permintaan / ${typeLabels[selected.type]}`}
            className={styles.inquiryDialog}
            onClose={() => setDetailOpen(false)}
          >
            <div className={styles.inquiryDetailHeading}>
              <h3>{selected.id.slice(0, 8).toUpperCase()}</h3>
              <span className={`${styles.statusBadge} ${styles[`status${selected.status}`]}`}>
                {statusLabels[selected.status]}
              </span>
              <time>{formatAdminDate(selected.createdAt)}</time>
            </div>
            <h4 className={styles.inquiryCustomerName}>{selected.name}</h4>
              <div className={styles.detailGrid}>
                <Detail label="Nama" value={selected.name} />
                <Detail label="Nomor WhatsApp" value={selected.phone} />
                <Detail label="Area" value={selected.area} />
                {selected.type === "SERVICE" && (
                  <>
                    <Detail label="Jenis kebutuhan" value={selected.serviceNeed} />
                    <Detail label="Jenis AC" value={selected.acType} />
                    <Detail label="Kapasitas" value={selected.capacity ? `${selected.capacity} PK` : null} />
                    <Detail label="Jumlah unit" value={selected.units?.toString()} />
                    <Detail label="Tanggal kebutuhan" value={formatAdminDate(selected.requestedDate)} />
                  </>
                )}
                {selected.type === "PRODUCT" && (
                  <>
                    <Detail label="Produk ditanyakan" value={selected.product?.name ?? selected.productNameSnapshot} />
                    <Detail label="Permintaan pemasangan" value={selected.installIncluded === null ? null : selected.installIncluded ? "Ya" : "Tidak"} />
                  </>
                )}
                {selected.type === "RENTAL" && (
                  <>
                    <Detail label="Tanggal acara" value={formatAdminDate(selected.requestedDate)} />
                    <Detail label="Luas venue" value={selected.eventAreaSqm ? `${selected.eventAreaSqm} m²` : null} />
                    <Detail label="Tipe venue" value={selected.venueType} />
                    <Detail label="Estimasi jumlah unit" value={selected.recommendedUnits?.toString()} />
                  </>
                )}
                <Detail label="Catatan pelanggan" value={selected.customerNote} full />
              </div>
              <div className={styles.detailActions}>
                {phoneDigits && (
                  <a
                    className={styles.secondaryButton}
                    href={`https://wa.me/${phoneDigits}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Hubungi via WhatsApp
                  </a>
                )}
                {!confirmDelete && (
                  <button
                    className={styles.dangerButton}
                    type="button"
                    disabled={saving || deleting}
                    onClick={() => setConfirmDelete(true)}
                  >
                    Hapus permintaan
                  </button>
                )}
              </div>
              {confirmDelete && (
                <div className={styles.dialogNotice} role="alert">
                  {error && <span>{error}</span>}
                  <strong>Hapus permintaan ini?</strong>
                  <span>
                    Data inquiry akan dihapus permanen. Transaksi yang pernah
                    terkait tetap ada, tetapi tautan ID inquiry akan dilepas.
                  </span>
                  <div className={styles.dialogActions}>
                    <button
                      className={styles.dangerButton}
                      type="button"
                      disabled={deleting}
                      onClick={() => void deleteSelectedInquiry()}
                    >
                      {deleting ? "Menghapus..." : "Ya, hapus permintaan"}
                    </button>
                    <button
                      className={styles.secondaryButton}
                      type="button"
                      disabled={deleting}
                      onClick={() => setConfirmDelete(false)}
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
              {!confirmDelete && (
              <form className={styles.updateForm} onSubmit={saveInquiry}>
                <h3>Tindak lanjut internal</h3>
                <label className={styles.fieldLabel} htmlFor="inquiry-status">
                  Status
                </label>
                <select
                  id="inquiry-status"
                  className={styles.input}
                  value={statusDraft}
                  onChange={(event) => {
                    if (selected) setDraftInquiryId(selected.id);
                    setStatusDraftValue(event.target.value as InquiryStatus);
                  }}
                >
                  {statuses.map((item) => (
                    <option key={item} value={item}>
                      {statusLabels[item]}
                    </option>
                  ))}
                </select>
                <label className={styles.fieldLabel} htmlFor="internal-note">
                  Catatan internal
                </label>
                <textarea
                  id="internal-note"
                  className={styles.textarea}
                  maxLength={2000}
                  rows={4}
                  value={noteDraft}
                  onChange={(event) => {
                    if (selected) setDraftInquiryId(selected.id);
                    setNoteDraftValue(event.target.value);
                  }}
                />
                {message && <div className={styles.successMessage} role="status">{message}</div>}
                <button className={styles.primaryButton} type="submit" disabled={saving}>
                  {saving ? "Menyimpan..." : "Simpan tindak lanjut"}
                </button>
              </form>
              )}
          </AdminDialog>
        )}
      </div>
    </div>
  );
}

function Detail({
  label,
  value,
  full = false,
}: {
  label: string;
  value: string | null | undefined;
  full?: boolean;
}) {
  return (
    <div className={`${styles.detailItem} ${full ? styles.detailFull : ""}`}>
      <span>{label}</span>
      <strong>{value || "—"}</strong>
    </div>
  );
}
