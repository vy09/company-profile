"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2, Upload } from "lucide-react";
import {
  adminApi,
  formatRupiah,
  type AdminProduct,
  type PageResult,
  type ProductImage,
} from "@/lib/admin-api";
import { AdminDialog } from "./AdminDialog";
import { notifyProductCatalogUpdated } from "@/lib/product-catalog-events";
import styles from "../admin.module.css";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_SORT_ORDER = 1000;
const MAX_ALT_TEXT_LENGTH = 180;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const productImageViews = [
  { key: "front", label: "Tampak depan", sortOrder: 0 },
  { key: "back", label: "Tampak belakang", sortOrder: 1 },
  { key: "detail", label: "Detail produk", sortOrder: 2 },
] as const;

type ImageDraft = { altText: string; sortOrder: string; isPrimary: boolean };
type ProductImageViewKey = (typeof productImageViews)[number]["key"];
type ProductImageViewFiles = Record<ProductImageViewKey, File | null>;
type ProductImageViewPreviews = Record<ProductImageViewKey, string>;
type ProductDraft = {
  sku: string;
  brand: string;
  name: string;
  model: string;
  description: string;
  condition: "NEW" | "SECOND";
  capacity: string;
  pk: string;
  price: string;
  energy: string;
  warranty: string;
  tone: "white" | "soft" | "blue";
  stockStatus: AdminProduct["stockStatus"];
  isActive: boolean;
};

function emptyProductDraft(): ProductDraft {
  return {
    sku: "",
    brand: "",
    name: "",
    model: "",
    description: "",
    condition: "NEW",
    capacity: "",
    pk: "1",
    price: "",
    energy: "",
    warranty: "",
    tone: "white",
    stockStatus: "AVAILABLE",
    isActive: true,
  };
}

function emptyProductImageViewFiles(): ProductImageViewFiles {
  return { front: null, back: null, detail: null };
}

function emptyProductImageViewPreviews(): ProductImageViewPreviews {
  return { front: "", back: "", detail: "" };
}

function productDraftFrom(product: AdminProduct): ProductDraft {
  return {
    sku: product.sku,
    brand: product.brand,
    name: product.name,
    model: product.model,
    description: product.description,
    condition: product.condition === "Baru" ? "NEW" : "SECOND",
    capacity: product.capacity,
    pk: String(product.pk),
    price: String(product.price),
    energy: product.energy,
    warranty: product.warranty,
    tone: product.tone,
    stockStatus: product.stockStatus,
    isActive: product.isActive,
  };
}

export function ProductImagesManager() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [productId, setProductId] = useState("");
  const [images, setImages] = useState<ProductImage[]>([]);
  const [imagesProductId, setImagesProductId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, ImageDraft>>({});
  const [replaceFiles, setReplaceFiles] = useState<Record<string, File | null>>({});
  const [productImageViewFiles, setProductImageViewFiles] =
    useState<ProductImageViewFiles>(emptyProductImageViewFiles);
  const [productImageViewPreviews, setProductImageViewPreviews] =
    useState<ProductImageViewPreviews>(emptyProductImageViewPreviews);
  const [reloadProducts, setReloadProducts] = useState(0);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingImages, setLoadingImages] = useState(false);
  const [busy, setBusy] = useState("");
  const [savingProduct, setSavingProduct] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [productDraft, setProductDraft] = useState<ProductDraft>(emptyProductDraft);
  const [productToDelete, setProductToDelete] = useState<AdminProduct | null>(null);
  const [deletingProduct, setDeletingProduct] = useState(false);
  const [imageToDelete, setImageToDelete] = useState<ProductImage | null>(null);
  const productImagePreviewRefs = useRef<Partial<ProductImageViewPreviews>>({});

  useEffect(
    () => () => {
      Object.values(productImagePreviewRefs.current).forEach((preview) => {
        if (preview) URL.revokeObjectURL(preview);
      });
    },
    [],
  );

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setLoadingProducts(true);
      try {
        const result = await adminApi<PageResult<AdminProduct>>(
          "/api/admin/products?page=1&pageSize=100",
        );
        if (!active) return;
        setProducts(result.items);
        setProductId((current) =>
          result.items.some((product) => product.id === current)
            ? current
            : result.items[0]?.id ?? "",
        );
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : "Produk katalog gagal dimuat.",
          );
        }
      } finally {
        if (active) setLoadingProducts(false);
      }
    });
    return () => {
      active = false;
    };
  }, [reloadProducts]);

  useEffect(() => {
    let active = true;
    if (!productId) return () => {
      active = false;
    };
    void Promise.resolve().then(async () => {
      if (!active) return;
      setLoadingImages(true);
      setError("");
      setMessage("");
      try {
        const result = await adminApi<ProductImage[]>(
          `/api/admin/products/${productId}/images`,
        );
        if (!active) return;
        setImages(result);
        setImagesProductId(productId);
        setDrafts(
          Object.fromEntries(
            result.map((image) => [
              image.id,
              {
                altText: image.altText,
                sortOrder: String(image.sortOrder),
                isPrimary: image.isPrimary,
              },
            ]),
          ),
        );
        setReplaceFiles({});
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : "Gambar produk gagal dimuat.",
          );
        }
      } finally {
        if (active) setLoadingImages(false);
      }
    });
    return () => {
      active = false;
    };
  }, [productId, reloadProducts]);

  const selectedProduct = useMemo(
    () => products.find((product) => product.id === productId) ?? null,
    [productId, products],
  );
  const shownImages = imagesProductId === productId ? images : [];

  function validateFile(file: File) {
    if (!allowedTypes.has(file.type)) {
      return "Gunakan file JPEG, PNG, atau WebP.";
    }
    if (file.size < 1 || file.size > MAX_IMAGE_BYTES) {
      return "Ukuran gambar harus lebih dari 0 dan maksimal 5 MB.";
    }
    return "";
  }

  function setImageDraft(imageId: string, patch: Partial<ImageDraft>) {
    setDrafts((current) => ({
      ...current,
      [imageId]: { ...current[imageId], ...patch },
    }));
  }

  function refreshImages() {
    setReloadProducts((value) => value + 1);
  }

  function beginCreateProduct() {
    setEditingProduct(null);
    setProductDraft(emptyProductDraft());
    resetProductImageDraft();
    setProductDialogOpen(true);
    setError("");
    setMessage("");
  }

  function beginEditProduct(product: AdminProduct) {
    setEditingProduct(product);
    setProductDraft(productDraftFrom(product));
    resetProductImageDraft();
    setProductId(product.id);
    setProductDialogOpen(true);
    setError("");
    setMessage("");
  }

  function updateProductDraft<K extends keyof ProductDraft>(
    key: K,
    value: ProductDraft[K],
  ) {
    setProductDraft((current) => ({ ...current, [key]: value }));
  }

  function resetProductImageDraft() {
    Object.values(productImagePreviewRefs.current).forEach((preview) => {
      if (preview) URL.revokeObjectURL(preview);
    });
    productImagePreviewRefs.current = {};
    setProductImageViewFiles(emptyProductImageViewFiles());
    setProductImageViewPreviews(emptyProductImageViewPreviews());
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingProduct) return;
    const pk = Number(productDraft.pk);
    const price = Number(productDraft.price);
    if (!Number.isFinite(pk) || !Number.isSafeInteger(price) || price <= 0) {
      setError("Periksa kapasitas PK dan harga produk.");
      return;
    }
    const missingViews = productImageViews.filter((view) => {
      const currentImage = editingProduct?.images.find(
        (image) => image.sortOrder === view.sortOrder,
      );
      return !currentImage && !productImageViewFiles[view.key];
    });
    if (missingViews.length > 0) {
      setError(
        `Wajib unggah foto: ${missingViews.map((view) => view.label.toLowerCase()).join(", ")}.`,
      );
      return;
    }
    for (const view of productImageViews) {
      const file = productImageViewFiles[view.key];
      if (!file) continue;
      const fileError = validateFile(file);
      if (fileError) {
        setError(fileError);
        return;
      }
    }

    setSavingProduct(true);
    setError("");
    setMessage("");
    let savedProduct: AdminProduct | null = null;
    try {
      const productData = { ...productDraft, pk, price };
      if (editingProduct) {
        savedProduct = await adminApi<AdminProduct>(
          `/api/admin/products/${editingProduct.id}`,
          {
            method: "PATCH",
            body: JSON.stringify(productData),
          },
        );
        for (const view of productImageViews) {
          const file = productImageViewFiles[view.key];
          if (!file) continue;
          const existingImage = editingProduct.images.find(
            (image) => image.sortOrder === view.sortOrder,
          );
          const imageBody = new FormData();
          imageBody.set("file", file);
          imageBody.set("altText", `${savedProduct.name} - ${view.label.toLowerCase()}`);
          imageBody.set("sortOrder", String(view.sortOrder));
          imageBody.set("isPrimary", String(view.sortOrder === 0));
          await adminApi(
            existingImage
              ? `/api/admin/products/${savedProduct.id}/images/${existingImage.id}`
              : `/api/admin/products/${savedProduct.id}/images`,
            {
              method: existingImage ? "PATCH" : "POST",
              body: imageBody,
            },
          );
        }
      } else {
        const body = new FormData();
        body.set("product", JSON.stringify(productData));
        for (const view of productImageViews) {
          const file = productImageViewFiles[view.key];
          if (file) body.set(view.key, file);
        }
        savedProduct = await adminApi<AdminProduct>("/api/admin/products", {
          method: "POST",
          body,
        });
      }
      setProductId(savedProduct.id);
      setProductDialogOpen(false);
      setMessage(productImageViews.some((view) => productImageViewFiles[view.key])
        ? editingProduct
          ? "Detail produk dan foto tampak depan, belakang, serta detail berhasil diperbarui."
          : "Produk dan tiga foto wajib berhasil ditambahkan ke katalog."
        : editingProduct
          ? "Detail katalog berhasil diperbarui."
          : "Produk baru berhasil ditambahkan ke katalog.");
      notifyProductCatalogUpdated();
      resetProductImageDraft();
      refreshImages();
    } catch (cause) {
      const detail =
        cause instanceof Error ? cause.message : "Terjadi kesalahan yang tidak diketahui.";
      if (savedProduct) {
        setProductDialogOpen(false);
        setError(`Detail produk tersimpan, tetapi sebagian foto gagal diproses: ${detail}`);
        notifyProductCatalogUpdated();
        refreshImages();
      } else {
        setError(`Produk atau foto wajib gagal disimpan: ${detail}`);
      }
    } finally {
      setSavingProduct(false);
    }
  }

  async function confirmDeleteProduct() {
    if (!productToDelete || deletingProduct) return;
    setDeletingProduct(true);
    setError("");
    setMessage("");
    try {
      const result = await adminApi<{
        deleted: boolean;
        cleanupPending: boolean;
      }>(`/api/admin/products/${productToDelete.id}`, { method: "DELETE" });
      setMessage(
        result.cleanupPending
          ? "Produk dihapus. Sebagian file gambar menunggu proses pembersihan ulang."
          : "Produk dan gambar terkait berhasil dihapus.",
      );
      notifyProductCatalogUpdated();
      if (productId === productToDelete.id) {
        setProductId("");
        setImages([]);
        setImagesProductId("");
      }
      setProductToDelete(null);
      refreshImages();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Produk gagal dihapus.");
    } finally {
      setDeletingProduct(false);
    }
  }

  function chooseProductImage(view: ProductImageViewKey, file: File | null) {
    if (!file) return;
    const fileError = validateFile(file);
    setError(fileError);
    if (fileError) {
      const currentPreview = productImagePreviewRefs.current[view];
      if (currentPreview) URL.revokeObjectURL(currentPreview);
      delete productImagePreviewRefs.current[view];
      setProductImageViewPreviews((current) => ({ ...current, [view]: "" }));
      setProductImageViewFiles((current) => ({ ...current, [view]: null }));
      return;
    }
    const currentPreview = productImagePreviewRefs.current[view];
    if (currentPreview) {
      URL.revokeObjectURL(currentPreview);
    }
    const previewUrl = URL.createObjectURL(file);
    productImagePreviewRefs.current[view] = previewUrl;
    setProductImageViewPreviews((current) => ({ ...current, [view]: previewUrl }));
    setProductImageViewFiles((current) => ({ ...current, [view]: file }));
  }

  async function saveImage(
    image: ProductImage,
    includeFile: boolean,
    patch: Partial<ImageDraft> = {},
  ) {
    if (!productId || busy) return;
    const currentDraft = drafts[image.id] ?? {
      altText: image.altText,
      sortOrder: String(image.sortOrder),
      isPrimary: image.isPrimary,
    };
    const draft = { ...currentDraft, ...patch };
    const sortOrder = Number(draft.sortOrder);
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > MAX_SORT_ORDER) {
      setError(`Urutan gambar harus berupa bilangan bulat antara 0 dan ${MAX_SORT_ORDER}.`);
      return;
    }
    if (
      (image.sortOrder <= 2 && sortOrder !== image.sortOrder) ||
      (image.sortOrder > 2 && sortOrder <= 2)
    ) {
      setError("Urutan tiga foto wajib tidak dapat diubah.");
      return;
    }
    if (draft.altText.trim().length < 3) {
      setError("Alt text minimal 3 karakter.");
      return;
    }
    const file = includeFile ? replaceFiles[image.id] : null;
    if (file) {
      const fileError = validateFile(file);
      if (fileError) {
        setError(fileError);
        return;
      }
    }
    setBusy(image.id);
    setError("");
    setMessage("");
    try {
      const body = new FormData();
      if (file) body.set("file", file);
      body.set("altText", draft.altText.trim());
      body.set("sortOrder", String(sortOrder));
      body.set("isPrimary", String(draft.isPrimary));
      const result = await adminApi<{
        image: ProductImage;
        cleanupPending: boolean;
      }>(`/api/admin/products/${productId}/images/${image.id}`, {
        method: "PATCH",
        body,
      });
      setMessage(
        result.cleanupPending
          ? "Gambar diperbarui, tetapi penghapusan file lama masih menunggu proses ulang."
          : "Perubahan gambar berhasil disimpan.",
      );
      notifyProductCatalogUpdated();
      await refreshImages();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Perubahan gambar gagal disimpan.",
      );
    } finally {
      setBusy("");
    }
  }

  function deleteImage(image: ProductImage) {
    if (!productId || busy) return;
    if (image.sortOrder <= 2) {
      setError("Foto tampak depan, belakang, dan detail wajib ada. Ganti foto melalui Edit detail produk.");
      return;
    }
    setImageToDelete(image);
    setError("");
    setMessage("");
  }

  async function confirmDeleteImage() {
    const image = imageToDelete;
    if (!image || !productId || busy) return;
    setBusy(image.id);
    setError("");
    setMessage("");
    try {
      const result = await adminApi<{ deleted: boolean; cleanupPending: boolean }>(
        `/api/admin/products/${productId}/images/${image.id}`,
        { method: "DELETE" },
      );
      setMessage(
        result.cleanupPending
          ? "Gambar dihapus dari katalog, tetapi file storage menunggu penghapusan ulang."
          : "Gambar berhasil dihapus.",
      );
      notifyProductCatalogUpdated();
      setImageToDelete(null);
      await refreshImages();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gambar gagal dihapus.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className={styles.dashboardPage}>
      <div className={styles.pageHeading}>
        <div>
          <div className={styles.eyebrow}>KATALOG PRODUK</div>
          <h1>Kelola katalog AC</h1>
          <p>
            Tambah dan edit detail produk, kondisi baru atau second, serta foto
            yang tampil di katalog publik.
          </p>
        </div>
        <button
          className={styles.primaryButton}
          type="button"
          onClick={beginCreateProduct}
        >
          <Plus size={16} aria-hidden="true" />
          Tambah produk
        </button>
      </div>

      {error && (
        <div className={styles.errorPanel} role="alert">
          <strong>Aksi gambar gagal</strong>
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className={styles.successBanner} role="status">
          {message}
        </div>
      )}

      <section className={styles.panel}>
        <div className={styles.panelHeading}>
          <div>
            <h2>Produk katalog</h2>
            <p>
              {products.length} produk terdaftar · produk nonaktif tidak tampil
              untuk pelanggan.
            </p>
          </div>
        </div>
        {loadingProducts ? (
          <div className={styles.loadingPanel}>Memuat produk...</div>
        ) : products.length === 0 ? (
          <div className={styles.emptyPanel}>
            Katalog masih kosong. Tambahkan produk pertama untuk mulai
            menampilkan unit AC.
          </div>
        ) : (
          <div className={styles.productAdminGrid}>
            {products.map((product) => {
              const primaryImage =
                product.images.find((image) => image.isPrimary) ??
                product.images[0];
              return (
                <article
                  className={`${styles.productAdminCard} ${
                    productId === product.id ? styles.productAdminCardSelected : ""
                  }`}
                  key={product.id}
                >
                  <button
                    className={styles.productAdminSelect}
                    type="button"
                    aria-pressed={productId === product.id}
                    onClick={() => setProductId(product.id)}
                  >
                    {primaryImage ? (
                      <Image
                        className={styles.productAdminThumbnail}
                        src={primaryImage.publicUrl}
                        alt=""
                        width={100}
                        height={76}
                        unoptimized
                      />
                    ) : (
                      <span className={styles.productAdminThumbnailFallback}>
                        Foto belum ada
                      </span>
                    )}
                    <span className={styles.productAdminInfo}>
                      <strong>{product.name}</strong>
                      <small>
                        {product.brand} · Seri {product.model} · {product.pk} PK
                      </small>
                      <small>
                        {product.condition} · {formatRupiah(product.price)} ·{" "}
                        {product.images.length} foto
                      </small>
                    </span>
                    <span
                      className={`${styles.productAdminBadge} ${
                        product.isActive
                          ? styles.productAdminBadgeActive
                          : styles.productAdminBadgeInactive
                      }`}
                    >
                      {product.isActive ? "Tampil" : "Disembunyikan"}
                    </span>
                  </button>
                  <div className={styles.productAdminActions}>
                    <button
                      className={styles.secondaryButton}
                      type="button"
                      onClick={() => beginEditProduct(product)}
                    >
                      <Pencil size={14} aria-hidden="true" />
                      Edit detail
                    </button>
                    <button
                      className={styles.dangerButton}
                      type="button"
                      onClick={() => setProductToDelete(product)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Hapus
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {selectedProduct && (loadingImages || shownImages.length > 0) && (
        <section className={styles.productImageSection}>
          <div className={styles.imageGrid}>
            {loadingImages ? (
              <div className={styles.loadingPanel}>Memuat gambar produk...</div>
            ) : (
              shownImages.map((image) => {
                const draft = drafts[image.id] ?? {
                  altText: image.altText,
                  sortOrder: String(image.sortOrder),
                  isPrimary: image.isPrimary,
                };
                const replacement = replaceFiles[image.id];
                return (
                  <article className={styles.imageCard} key={image.id}>
                    <div className={styles.imagePreview}>
                      <Image
                        src={image.publicUrl}
                        alt={image.altText}
                        width={600}
                        height={400}
                        unoptimized
                      />
                      {image.isPrimary && (
                        <span className={styles.primaryTag}>Gambar utama</span>
                      )}
                    </div>
                    <div className={styles.imageCardBody}>
                      <label className={styles.fieldLabel} htmlFor={`alt-${image.id}`}>
                        Alt text
                      </label>
                      <input
                        id={`alt-${image.id}`}
                        className={styles.input}
                        value={draft.altText}
                        maxLength={MAX_ALT_TEXT_LENGTH}
                        minLength={3}
                        onChange={(event) =>
                          setImageDraft(image.id, { altText: event.target.value })
                        }
                      />
                      <div className={styles.imageMetaRow}>
                        <label className={styles.fieldLabel} htmlFor={`order-${image.id}`}>
                          Urutan
                        </label>
                        <input
                          id={`order-${image.id}`}
                          className={`${styles.input} ${styles.orderInput}`}
                          type="number"
                          min="0"
                          disabled={image.sortOrder <= 2}
                          max={MAX_SORT_ORDER}
                          step="1"
                          value={draft.sortOrder}
                          onChange={(event) =>
                            setImageDraft(image.id, { sortOrder: event.target.value })
                          }
                        />
                      </div>
                      <label className={styles.filePicker}>
                        Ganti file
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(event) => {
                            const file = event.target.files?.[0] ?? null;
                            event.currentTarget.value = "";
                            if (file) {
                              const fileError = validateFile(file);
                              setError(fileError);
                              if (!fileError) {
                                setReplaceFiles((current) => ({
                                  ...current,
                                  [image.id]: file,
                                }));
                              } else {
                                setReplaceFiles((current) => ({
                                  ...current,
                                  [image.id]: null,
                                }));
                              }
                            }
                          }}
                        />
                      </label>
                      {replacement && (
                        <span className={styles.fileName}>{replacement.name}</span>
                      )}
                      <div className={styles.imageActions}>
                        <button
                          className={styles.secondaryButton}
                          type="button"
                          disabled={busy !== ""}
                          onClick={() => void saveImage(image, true)}
                        >
                          {busy === image.id ? "Menyimpan..." : "Simpan perubahan"}
                        </button>
                        {image.sortOrder > 2 && (
                          <button
                            className={styles.dangerButton}
                            type="button"
                            disabled={busy !== ""}
                            onClick={() => void deleteImage(image)}
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>

        </section>
      )}

      {productDialogOpen && (
        <AdminDialog
          title={editingProduct ? "Edit detail produk" : "Tambah produk katalog"}
          className={styles.productDialog}
          onClose={() => {
            if (!savingProduct) {
              setProductDialogOpen(false);
              resetProductImageDraft();
            }
          }}
        >
          <p className={styles.dialogDescription}>
            Isi merk, seri, kondisi unit, harga, dan detail yang akan dibaca
            pelanggan pada katalog. Foto disimpan sebagai galeri yang terhubung
            ke produk ini.
          </p>
          {error && <div className={styles.formAlert} role="alert">{error}</div>}
          <form
            className={styles.productFormGrid}
            onSubmit={saveProduct}
            aria-busy={savingProduct}
          >
            <label className={styles.filterField}>
              <span>Merk *</span>
              <input
                className={styles.input}
                value={productDraft.brand}
                minLength={2}
                maxLength={80}
                onChange={(event) => updateProductDraft("brand", event.target.value)}
                required
              />
            </label>
            <label className={styles.filterField}>
              <span>Seri / model *</span>
              <input
                className={styles.input}
                value={productDraft.model}
                minLength={2}
                maxLength={80}
                onChange={(event) => updateProductDraft("model", event.target.value)}
                required
              />
            </label>
            <label className={styles.filterField}>
              <span>SKU katalog *</span>
              <input
                className={styles.input}
                value={productDraft.sku}
                minLength={2}
                maxLength={191}
                onChange={(event) => updateProductDraft("sku", event.target.value)}
                required
              />
            </label>
            <label className={`${styles.filterField} ${styles.productFormFull}`}>
              <span>Judul produk *</span>
              <input
                className={styles.input}
                value={productDraft.name}
                minLength={3}
                maxLength={120}
                onChange={(event) => updateProductDraft("name", event.target.value)}
                required
              />
            </label>
            <label className={styles.filterField}>
              <span>Kondisi unit *</span>
              <select
                className={styles.input}
                value={productDraft.condition}
                onChange={(event) =>
                  updateProductDraft("condition", event.target.value as ProductDraft["condition"])
                }
              >
                <option value="NEW">Baru</option>
                <option value="SECOND">Second / bekas</option>
              </select>
            </label>
            <label className={styles.filterField}>
              <span>Kapasitas tampilan *</span>
              <input
                className={styles.input}
                placeholder="Contoh: 1 PK"
                value={productDraft.capacity}
                minLength={2}
                maxLength={40}
                onChange={(event) => updateProductDraft("capacity", event.target.value)}
                required
              />
            </label>
            <label className={styles.filterField}>
              <span>Kapasitas PK *</span>
              <input
                className={styles.input}
                type="number"
                min="0.5"
                max="50"
                step="0.5"
                value={productDraft.pk}
                onChange={(event) => updateProductDraft("pk", event.target.value)}
                required
              />
            </label>
            <label className={styles.filterField}>
              <span>Harga unit (IDR) *</span>
              <input
                className={styles.input}
                type="number"
                min="1"
                max="2147483647"
                step="1"
                inputMode="numeric"
                value={productDraft.price}
                onChange={(event) => updateProductDraft("price", event.target.value)}
                required
              />
            </label>
            <label className={styles.filterField}>
              <span>Informasi energi / refrigeran *</span>
              <input
                className={styles.input}
                value={productDraft.energy}
                maxLength={120}
                onChange={(event) => updateProductDraft("energy", event.target.value)}
                required
              />
            </label>
            <label className={styles.filterField}>
              <span>Garansi / kondisi *</span>
              <input
                className={styles.input}
                value={productDraft.warranty}
                maxLength={120}
                onChange={(event) => updateProductDraft("warranty", event.target.value)}
                required
              />
            </label>
            <label className={`${styles.filterField} ${styles.productFormFull}`}>
              <span>Detail produk untuk pelanggan *</span>
              <textarea
                className={styles.textarea}
                rows={4}
                minLength={10}
                maxLength={2000}
                value={productDraft.description}
                placeholder="Jelaskan kondisi dan informasi produk yang sudah dipastikan."
                onChange={(event) =>
                  updateProductDraft("description", event.target.value)
                }
                required
              />
            </label>
            <section className={`${styles.productViewUploadSection} ${styles.productFormFull}`}>
              <div className={styles.productImageGalleryHeading}>
                <strong>Foto produk wajib *</strong>
                <span>
                  Unggah tampak depan, tampak belakang, dan detail produk. JPEG, PNG, atau WebP · Maks. 5 MB per foto.
                </span>
              </div>
              <div className={styles.productViewUploadGrid}>
                {productImageViews.map((view) => {
                  const existingImage = editingProduct?.images.find(
                    (image) => image.sortOrder === view.sortOrder,
                  );
                  const file = productImageViewFiles[view.key];
                  const preview = productImageViewPreviews[view.key];
                  return (
                    <div className={styles.productViewUploadCard} key={view.key}>
                      <strong>{view.label} *</strong>
                      <div className={styles.productViewUploadPreview}>
                        {preview || existingImage?.publicUrl ? (
                          <Image
                            src={preview || existingImage?.publicUrl || ""}
                            alt={`${view.label} ${productDraft.name || "produk"}`}
                            width={480}
                            height={320}
                            unoptimized
                          />
                        ) : (
                          <span>Foto belum diunggah</span>
                        )}
                      </div>
                      <label className={styles.uploadDropzone}>
                        <Upload size={20} aria-hidden="true" />
                        <strong>
                          {file?.name ??
                            (existingImage ? "Ganti foto" : "Pilih foto wajib")}
                        </strong>
                        <small>
                          {existingImage && !file
                            ? "Foto saat ini tersimpan"
                            : "Pilih file untuk tampilan ini"}
                        </small>
                        <input
                          className={styles.uploadInput}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          aria-label={`Unggah foto ${view.label.toLowerCase()}`}
                          onChange={(event) => {
                            chooseProductImage(
                              view.key,
                              event.currentTarget.files?.[0] ?? null,
                            );
                            event.currentTarget.value = "";
                          }}
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </section>
            <label className={styles.filterField}>
              <span>Status stok *</span>
              <select
                className={styles.input}
                value={productDraft.stockStatus}
                onChange={(event) =>
                  updateProductDraft(
                    "stockStatus",
                    event.target.value as ProductDraft["stockStatus"],
                  )
                }
              >
                <option value="AVAILABLE">Tersedia</option>
                <option value="OUT_OF_STOCK">Stok habis</option>
                <option value="INQUIRY_ONLY">Tanyakan ketersediaan</option>
              </select>
            </label>
            <label className={`${styles.checkboxField} ${styles.productFormFull}`}>
              <input
                type="checkbox"
                checked={productDraft.isActive}
                onChange={(event) =>
                  updateProductDraft("isActive", event.target.checked)
                }
              />
              Tampilkan produk ini di katalog publik
            </label>
            <div className={`${styles.dialogActions} ${styles.productFormFull}`}>
              <button
                className={styles.primaryButton}
                type="submit"
                disabled={savingProduct}
              >
                {savingProduct
                  ? "Menyimpan..."
                  : editingProduct
                    ? "Simpan perubahan"
                    : "Tambah produk"}
              </button>
              <button
                className={styles.secondaryButton}
                type="button"
                disabled={savingProduct}
                onClick={() => {
                  setProductDialogOpen(false);
                  resetProductImageDraft();
                }}
              >
                Batal
              </button>
            </div>
          </form>
        </AdminDialog>
      )}

      {productToDelete && (
        <AdminDialog
          title="Hapus produk dari katalog?"
          onClose={() => {
            if (!deletingProduct) setProductToDelete(null);
          }}
        >
          <strong className={styles.deleteImageName}>
            {productToDelete.brand} · {productToDelete.name}
          </strong>
          <div className={styles.dialogWarning}>
            <strong>Produk dan gambarnya akan dihapus permanen</strong>
            <span>
              Inquiry dan transaksi lama tetap tersimpan; relasi produk pada
              catatan lama akan dilepas. Penghapusan file gambar dilakukan
              melalui antrean storage.
            </span>
          </div>
          {error && <div className={styles.formAlert} role="alert">{error}</div>}
          <div className={styles.dialogActions}>
            <button
              className={styles.secondaryButton}
              type="button"
              disabled={deletingProduct}
              onClick={() => setProductToDelete(null)}
            >
              Batal
            </button>
            <button
              className={styles.dangerButton}
              type="button"
              disabled={deletingProduct}
              onClick={() => void confirmDeleteProduct()}
            >
              {deletingProduct ? "Menghapus..." : "Ya, hapus produk"}
            </button>
          </div>
        </AdminDialog>
      )}

      {imageToDelete && (
        <AdminDialog
          title="Hapus gambar produk?"
          onClose={() => {
            if (!busy) setImageToDelete(null);
          }}
        >
          <strong className={styles.deleteImageName}>{imageToDelete.altText}</strong>
          <div className={styles.dialogWarning}>
            <strong>
              {imageToDelete.isPrimary
                ? "Gambar ini adalah gambar utama"
                : "Tindakan ini tidak dapat dipulihkan"}
            </strong>
            <span>
              {imageToDelete.isPrimary
                ? "Jika dihapus, gambar urutan berikutnya menjadi utama. Jika semua gambar dihapus, ilustrasi bawaan akan ditampilkan."
                : "Gambar ini akan dihapus dari katalog produk."}
            </span>
          </div>
          {error && <div className={styles.formAlert} role="alert">{error}</div>}
          <div className={styles.dialogActions}>
            <button
              className={styles.secondaryButton}
              type="button"
              disabled={Boolean(busy)}
              onClick={() => setImageToDelete(null)}
            >
              Batal
            </button>
            <button
              className={styles.dangerButton}
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void confirmDeleteImage()}
            >
              {busy ? "Menghapus..." : "Hapus gambar"}
            </button>
          </div>
        </AdminDialog>
      )}
    </div>
  );
}
