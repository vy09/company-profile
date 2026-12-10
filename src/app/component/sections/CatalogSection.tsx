"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type UIEvent,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { formatRupiah, type Product } from "../../data/data";
import CatalogProductPhoto from "./CatalogProductPhoto";
import { PRODUCT_CATALOG_CHANNEL } from "@/lib/product-catalog-events";
import {
  Arrow,
  ProductIllustration,
  type ProductIllustrationView,
} from "../sections/Shared";

type Props = {
  onSelectProduct: (product: Product) => void;
};

const conditionOptions = ["Semua", "Baru", "Second"];
const capacityOptions = ["Semua PK", "0,5 PK", "1 PK", "1,5–2 PK"];
const pageSize = 6;
const productViews: { id: ProductIllustrationView; label: string }[] = [
  { id: "front", label: "Tampak depan" },
  { id: "angle", label: "Sisi unit" },
  { id: "detail", label: "Detail kisi" },
];
const photoViewLabels: Record<number, string> = {
  0: "Tampak depan",
  1: "Tampak belakang",
  2: "Detail produk",
};

function getPhotoViewLabel(sortOrder: number | undefined, index: number) {
  if (sortOrder === undefined) return `Foto ${index + 1}`;
  return photoViewLabels[sortOrder] ?? `Foto tambahan ${sortOrder - 2}`;
}

export default function CatalogSection({ onSelectProduct }: Props) {
  const [condition, setCondition] = useState("Semua");
  const [capacity, setCapacity] = useState("Semua PK");
  const [currentPage, setCurrentPage] = useState(1);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [catalogError, setCatalogError] = useState("");

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;

    async function loadProductImages() {
      controller?.abort();
      const requestController = new AbortController();
      controller = requestController;
      try {
        const response = await fetch("/api/products?pageSize=100", {
          signal: requestController.signal,
          cache: "no-store",
        });
        const payload: unknown = await response.json();
        if (!response.ok) {
          throw new Error(readApiError(payload));
        }

        if (active) {
          setCatalogProducts(readProductItems(payload));
          setCatalogError("");
          setCurrentPage(1);
        }
      } catch (error) {
        if (requestController.signal.aborted || !active) return;
        setCatalogError(
          error instanceof Error
            ? `Katalog produk belum dapat dimuat: ${error.message}`
            : "Katalog produk belum dapat dimuat. Silakan coba lagi nanti.",
        );
      } finally {
        if (active && !requestController.signal.aborted) setLoadingProducts(false);
      }
    }

    const channel =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel(PRODUCT_CATALOG_CHANNEL);
    const refreshOnFocus = () => void loadProductImages();
    channel?.addEventListener("message", refreshOnFocus);
    window.addEventListener("focus", refreshOnFocus);
    void loadProductImages();
    return () => {
      active = false;
      controller?.abort();
      channel?.removeEventListener("message", refreshOnFocus);
      channel?.close();
      window.removeEventListener("focus", refreshOnFocus);
    };
  }, []);

  const filteredProducts = catalogProducts.filter((product) => {
    const matchesCondition =
      condition === "Semua" || product.condition === condition;
    const matchesCapacity =
      capacity === "Semua PK" ||
      (capacity === "1,5–2 PK"
        ? product.pk >= 1.5 && product.pk <= 2
        : product.capacity === capacity);
    return matchesCondition && matchesCapacity;
  });
  const pageCount = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const visibleProducts = filteredProducts.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const firstProduct = filteredProducts.length
    ? (currentPage - 1) * pageSize + 1
    : 0;
  const lastProduct = Math.min(currentPage * pageSize, filteredProducts.length);

  return (
    <section className="catalog-section section-pad" id="jual-ac">
      <div className="site-shell">
        <span className="eyebrow">02 / Jual AC</span>
        <h2 className="section-heading">Baru atau second, pilih yang pas.</h2>
        <p className="section-copy">
          Satu katalog untuk semua kebutuhan. Unit second sudah diperiksa
          teknisi.
        </p>
        <div className="catalog-toolbar" aria-label="Filter katalog AC">
          <div className="catalog-filter-row">
            <div className="filter-group" aria-label="Kondisi unit">
              {conditionOptions.map((option) => (
                <button
                  className={`filter-pill ${condition === option ? "is-selected" : ""}`}
                  type="button"
                  key={option}
                  aria-pressed={condition === option}
                  onClick={() => {
                    setCondition(option);
                    setCurrentPage(1);
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
            <div className="filter-group" aria-label="Kapasitas AC">
              {capacityOptions.map((option) => (
                <button
                  className={`filter-pill ${capacity === option ? "is-selected" : ""}`}
                  type="button"
                  key={option}
                  aria-pressed={capacity === option}
                  onClick={() => {
                    setCapacity(option);
                    setCurrentPage(1);
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="price-notice">
          <strong>HARGA UNIT SAJA —</strong>
          Belum termasuk jasa pemasangan, pipa, bracket, dan ongkir. Biaya
          tambahan dihitung terpisah.
        </div>
        {catalogError && (
          <p className="catalog-load-error" role="status">
            {catalogError} Hubungi kami melalui WhatsApp untuk informasi produk.
          </p>
        )}
        <div className="product-grid" aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            {loadingProducts ? (
              <motion.p
                className="catalog-empty"
                key="loading-catalog"
                role="status"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                Memuat katalog produk...
              </motion.p>
            ) : visibleProducts.length ? (
              visibleProducts.map((product) => (
                <motion.article
                  className="product-card"
                  key={product.id ?? product.sku ?? product.model}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  whileHover={{ y: -3, scale: 1.005 }}
                  whileTap={{ scale: 0.995 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  <ProductGallery
                    key={`${product.id ?? product.model}-${product.images?.map((image) => `${image.id}:${image.publicUrl}`).join("|") ?? ""}`}
                    product={product}
                  />
                  <div className="product-info">
                    <span className="product-specs">
                      {product.brand} · {product.model} · {product.capacity}
                    </span>
                    <h3>{product.name}</h3>
                    <p className="product-description">
                      {product.description || product.energy}
                    </p>
                    <p className="product-warranty">
                      {product.energy} · {product.warranty}
                    </p>
                    {product.stockStatus !== "AVAILABLE" && (
                      <span className="product-stock-status">
                        {product.stockStatus === "OUT_OF_STOCK"
                          ? "Stok tidak tersedia"
                          : "Tanyakan ketersediaan"}
                      </span>
                    )}
                    <strong className="product-price">
                      {formatRupiah(product.price)}
                    </strong>
                    <button
                      className="product-action"
                      type="button"
                      onClick={() => onSelectProduct(product)}
                    >
                      Tanya stok & detail <Arrow />
                    </button>
                  </div>
                </motion.article>
              ))
            ) : (
              <motion.p
                className="catalog-empty"
                key="empty-catalog"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                Belum ada unit pada pilihan ini. Coba filter lainnya.
              </motion.p>
            )}
          </AnimatePresence>
        </div>
        <p className="catalog-results-count" aria-live="polite">
          Menampilkan {firstProduct}–{lastProduct} dari {filteredProducts.length}{" "}
          unit
        </p>
        {pageCount > 1 && (
          <nav className="catalog-pagination" aria-label="Halaman katalog AC">
            <button
              type="button"
              onClick={() => setCurrentPage((page) => page - 1)}
              disabled={currentPage === 1}
            >
              Sebelumnya
            </button>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map(
              (page) => (
                <button
                  className={currentPage === page ? "is-current" : ""}
                  type="button"
                  key={page}
                  aria-current={currentPage === page ? "page" : undefined}
                  aria-label={`Halaman ${page}`}
                  onClick={() => setCurrentPage(page)}
                >
                  {page}
                </button>
              ),
            )}
            <button
              type="button"
              onClick={() => setCurrentPage((page) => page + 1)}
              disabled={currentPage === pageCount}
            >
              Berikutnya
            </button>
          </nav>
        )}
        <p className="section-footnote">
          Harga belum termasuk pemasangan. Tanyakan kondisi, ketersediaan stok,
          dan ongkir untuk alamat Anda.
        </p>
      </div>
    </section>
  );
}

function ProductGallery({ product }: { product: Product }) {
  const [activeView, setActiveView] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const photos = product.images ?? [];
  const slideCount = photos.length || productViews.length;

  const showView = (index: number) => {
    const nextView = (index + slideCount) % slideCount;
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({
      left: nextView * track.clientWidth,
      behavior: "smooth",
    });
    setActiveView(nextView);
  };

  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    const track = event.currentTarget;
    if (!track.clientWidth) return;
    setActiveView(
      Math.min(
        slideCount - 1,
        Math.round(track.scrollLeft / track.clientWidth),
      ),
    );
  };

  return (
    <div
      className="product-stage product-gallery"
      role="region"
      aria-label={`Gambar ${product.name}`}
      aria-roledescription="carousel"
    >
      <span
        className={`condition-badge ${product.condition === "Second" ? "condition-badge--used" : ""}`}
      >
        {product.condition === "Second" ? "SECOND • TERUJI" : "BARU"}
      </span>
      <div
        className="product-gallery-track"
        ref={trackRef}
        onScroll={handleScroll}
        tabIndex={0}
        aria-label="Geser untuk melihat tampilan unit"
      >
        {photos.length
          ? photos.map((photo, index) => (
              <div
                className="product-gallery-slide"
                key={photo.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${getPhotoViewLabel(photo.sortOrder, index)}: ${photo.altText}`}
                aria-hidden={activeView !== index}
              >
                <CatalogProductPhoto
                  photo={photo}
                  name={product.name}
                  tone={product.tone}
                />
              </div>
            ))
          : productViews.map((view, index) => (
              <div
                className="product-gallery-slide"
                key={view.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${view.label}, ${index + 1} dari ${productViews.length}`}
                aria-hidden={activeView !== index}
              >
                <ProductIllustration tone={product.tone} view={view.id} />
              </div>
            ))}
      </div>
      <span className="product-gallery-label" aria-live="polite">
        {photos.length
          ? `${getPhotoViewLabel(photos[activeView]?.sortOrder, activeView)} · ${activeView + 1} dari ${photos.length}`
          : productViews[activeView].label}
      </span>
      <button
        className="product-gallery-arrow product-gallery-arrow--previous"
        type="button"
        aria-label={`Tampilan sebelumnya untuk ${product.name}`}
        onClick={() => showView(activeView - 1)}
      >
        <ChevronLeft size={17} strokeWidth={1.75} />
      </button>
      <button
        className="product-gallery-arrow product-gallery-arrow--next"
        type="button"
        aria-label={`Tampilan berikutnya untuk ${product.name}`}
        onClick={() => showView(activeView + 1)}
      >
        <ChevronRight size={17} strokeWidth={1.75} />
      </button>
      <div className="product-gallery-dots" role="group" aria-label="Pilih gambar AC">
        {Array.from({ length: slideCount }, (_, index) => (
          <button
            className={`product-gallery-dot ${activeView === index ? "is-active" : ""}`}
            key={photos[index]?.id ?? productViews[index]?.id}
            type="button"
            aria-label={`${photos.length ? getPhotoViewLabel(photos[index]?.sortOrder, index) : productViews[index].label} untuk ${product.name}`}
            aria-pressed={activeView === index}
            onClick={() => showView(index)}
          />
        ))}
      </div>
    </div>
  );
}

function readProductItems(payload: unknown) {
  if (!payload || typeof payload !== "object" || !("data" in payload)) {
    throw new Error("Respons katalog tidak valid.");
  }
  const data = payload.data;
  if (!data || typeof data !== "object" || !("items" in data) || !Array.isArray(data.items)) {
    throw new Error("Respons katalog tidak valid.");
  }

  return data.items.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const product = item as Record<string, unknown>;
    if (
      typeof product.id !== "string" ||
      typeof product.sku !== "string" ||
      typeof product.brand !== "string" ||
      typeof product.name !== "string" ||
      typeof product.model !== "string" ||
      typeof product.description !== "string" ||
      (product.condition !== "Baru" && product.condition !== "Second") ||
      typeof product.capacity !== "string" ||
      typeof product.pk !== "number" ||
      typeof product.price !== "number" ||
      typeof product.energy !== "string" ||
      typeof product.warranty !== "string" ||
      typeof product.tone !== "string" ||
      (product.stockStatus !== "AVAILABLE" &&
        product.stockStatus !== "OUT_OF_STOCK" &&
        product.stockStatus !== "INQUIRY_ONLY") ||
      !Array.isArray(product.images)
    ) {
      return [];
    }
    const images = product.images.filter(
      (image): image is NonNullable<Product["images"]>[number] =>
        Boolean(
          image &&
            typeof image === "object" &&
            "id" in image &&
            typeof image.id === "string" &&
            "publicUrl" in image &&
            typeof image.publicUrl === "string" &&
            "altText" in image &&
            typeof image.altText === "string" &&
            "sortOrder" in image &&
            typeof image.sortOrder === "number" &&
            "isPrimary" in image &&
            typeof image.isPrimary === "boolean",
        ),
    );
    return [{ ...product, images } as Product];
  });
}

function readApiError(payload: unknown) {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    payload.error &&
    typeof payload.error === "object" &&
    "message" in payload.error &&
    typeof payload.error.message === "string"
  ) {
    return payload.error.message;
  }
  return "Respons server tidak valid.";
}
