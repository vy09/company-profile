export type InquiryStatus =
  | "NEW"
  | "CONTACTED"
  | "CONFIRMED"
  | "COMPLETED"
  | "CANCELLED";
export type InquiryType = "SERVICE" | "PRODUCT" | "RENTAL";
export type TransactionKind =
  | "SERVICE_INCOME"
  | "PRODUCT_SALE_INCOME"
  | "AC_PURCHASE_EXPENSE"
  | "PARTS_PURCHASE_EXPENSE"
  | "STORE_EXPENSE";
export type TransactionStatus = "RECORDED" | "PAID" | "CANCELLED";

export type PageResult<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};

export type AdminInquiry = {
  id: string;
  type: InquiryType;
  status: InquiryStatus;
  name: string;
  phone: string;
  area: string;
  requestedDate: string | null;
  serviceNeed: string | null;
  acType: string | null;
  capacity: string | number | null;
  units: number | null;
  productId: string | null;
  productNameSnapshot: string | null;
  installIncluded: boolean | null;
  eventAreaSqm: number | null;
  venueType: string | null;
  recommendedUnits: number | null;
  customerNote: string | null;
  internalNote: string | null;
  createdAt: string;
  product: { id: string; sku: string; name: string } | null;
};

export type AdminProduct = {
  id: string;
  sku: string;
  brand: string;
  name: string;
  model: string;
  description: string;
  condition: "Baru" | "Second";
  capacity: string;
  pk: number;
  price: number;
  energy: string;
  warranty: string;
  tone: "white" | "soft" | "blue";
  stockStatus: "AVAILABLE" | "OUT_OF_STOCK" | "INQUIRY_ONLY";
  isActive: boolean;
  images: ProductImage[];
};

export type ProductImage = {
  id: string;
  publicUrl: string;
  altText: string;
  sortOrder: number;
  isPrimary: boolean;
  objectKey?: string;
};

export type AdminTransaction = {
  id: string;
  kind: TransactionKind;
  status: TransactionStatus;
  occurredAt: string;
  amount: string;
  method: string | null;
  description: string;
  internalNote: string | null;
  inquiryId: string | null;
  createdAt: string;
  inquiry?: {
    id: string;
    name: string;
    type: InquiryType;
    phone: string;
    area: string;
    serviceNeed: string | null;
    acType: string | null;
    capacity: string | null;
    units: number | null;
    productNameSnapshot: string | null;
  } | null;
  product?: {
    id: string;
    sku: string;
    name: string;
    brand: string;
    model: string;
  } | null;
};

export type RevenueSummary = {
  serviceIncome: string;
  salesIncome: string;
  acPurchases: string;
  partsPurchases: string;
  storeExpenses: string;
  totalIncome: string;
  totalExpenses: string;
  netProfit: string;
};

export type AdminRevenueSummary = Omit<RevenueSummary, "netProfit"> & {
  netProfit?: string;
};

export class AdminApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = "AdminApiError";
  }
}

export async function adminApi<T>(
  input: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(input, {
      ...init,
      headers,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new AdminApiError(
      "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.",
      0,
      "NETWORK_ERROR",
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new AdminApiError(
      "Server mengirim respons yang tidak dapat dibaca.",
      response.status,
      "INVALID_RESPONSE",
    );
  }

  if (!payload || typeof payload !== "object") {
    throw new AdminApiError(
      "Format respons server tidak valid.",
      response.status,
      "INVALID_RESPONSE",
    );
  }

  const body = payload as {
    data?: unknown;
    error?: { code?: string; message?: string } | null;
  };
  if (!response.ok) {
    throw new AdminApiError(
      body.error?.message ?? "Permintaan gagal diproses.",
      response.status,
      body.error?.code ?? "REQUEST_FAILED",
    );
  }
  if (!("data" in body) || body.data === null) {
    throw new AdminApiError(
      "Server belum mengonfirmasi permintaan.",
      response.status,
      "INVALID_RESPONSE",
    );
  }
  return body.data as T;
}

export function formatRupiah(value: string | number | bigint) {
  const amount = typeof value === "bigint" ? value : BigInt(value);
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatAdminDate(value: string | null | undefined) {
  if (!value) return "—";
  const datePart = value.slice(0, 10);
  const date = new Date(`${datePart}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "Tanggal tidak valid";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}
