import { getPrisma } from "./client";
import { ApiError } from "./errors";
import {
  toDate,
  toEndDate,
  transactionCreateSchema,
  transactionListQuerySchema,
  transactionUpdateSchema,
  type TransactionCreateInput,
} from "./schemas";

type RevenueEntry = {
  kind:
    | "SERVICE_INCOME"
    | "PRODUCT_SALE_INCOME"
    | "AC_PURCHASE_EXPENSE"
    | "PARTS_PURCHASE_EXPENSE"
    | "STORE_EXPENSE";
  amount: bigint;
};

export function calculateRevenueSummary(entries: RevenueEntry[]) {
  const totals = {
    serviceIncome: BigInt(0),
    salesIncome: BigInt(0),
    acPurchases: BigInt(0),
    partsPurchases: BigInt(0),
    storeExpenses: BigInt(0),
  };

  for (const entry of entries) {
    if (entry.kind === "SERVICE_INCOME") totals.serviceIncome += entry.amount;
    if (entry.kind === "PRODUCT_SALE_INCOME") totals.salesIncome += entry.amount;
    if (entry.kind === "AC_PURCHASE_EXPENSE") totals.acPurchases += entry.amount;
    if (entry.kind === "PARTS_PURCHASE_EXPENSE") totals.partsPurchases += entry.amount;
    if (entry.kind === "STORE_EXPENSE") totals.storeExpenses += entry.amount;
  }

  const totalIncome = totals.serviceIncome + totals.salesIncome;
  const totalExpenses =
    totals.acPurchases + totals.partsPurchases + totals.storeExpenses;
  return {
    serviceIncome: totals.serviceIncome.toString(),
    salesIncome: totals.salesIncome.toString(),
    acPurchases: totals.acPurchases.toString(),
    partsPurchases: totals.partsPurchases.toString(),
    storeExpenses: totals.storeExpenses.toString(),
    totalIncome: totalIncome.toString(),
    totalExpenses: totalExpenses.toString(),
    netProfit: (totalIncome - totalExpenses).toString(),
  };
}

function serializeTransaction<T extends { amount: bigint }>(transaction: T) {
  return { ...transaction, amount: transaction.amount.toString() };
}

export async function createTransaction(
  userId: string,
  input: unknown,
) {
  const data = transactionCreateSchema.parse(input);
  const prisma = getPrisma();
  await assertRelatedRecords(data);

  const transaction = await prisma.businessTransaction.create({
    data: {
      kind: data.kind,
      status: data.status,
      occurredAt: toDate(data.date),
      amount: BigInt(data.amount),
      method: data.method || null,
      description: data.description,
      internalNote: data.internalNote || null,
      inquiryId: data.inquiryId || null,
      productId: data.productId || null,
      createdById: userId,
    },
  });
  return serializeTransaction(transaction);
}

async function assertRelatedRecords(
  data: TransactionCreateInput,
) {
  const prisma = getPrisma();
  if (data.inquiryId) {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: data.inquiryId },
      select: { id: true, status: true },
    });
    if (!inquiry) throw new ApiError(400, "INVALID_INQUIRY", "Permintaan terkait tidak ditemukan.");
    if (inquiry.status === "COMPLETED" || inquiry.status === "CANCELLED") {
      throw new ApiError(409, "INQUIRY_CLOSED", "Permintaan yang sudah selesai atau dibatalkan tidak dapat dikaitkan ke transaksi baru.");
    }
    const paidTransaction = await prisma.businessTransaction.findFirst({
      where: { inquiryId: inquiry.id, status: "PAID" },
      select: { id: true },
    });
    if (paidTransaction) {
      throw new ApiError(409, "INQUIRY_ALREADY_PAID", "Permintaan ini sudah memiliki transaksi lunas.");
    }
  }
  if (data.productId) {
    const product = await prisma.product.findUnique({
      where: { id: data.productId },
      select: { id: true },
    });
    if (!product) throw new ApiError(400, "INVALID_PRODUCT", "Produk terkait tidak ditemukan.");
  }
}

export async function listTransactions(searchParams: URLSearchParams) {
  const query = transactionListQuerySchema.parse(
    Object.fromEntries(searchParams.entries()),
  );
  if (query.from && query.to && query.from > query.to) {
    throw new ApiError(400, "INVALID_DATE_RANGE", "Tanggal awal harus sebelum tanggal akhir.");
  }

  const where = {
    ...(query.kind ? { kind: query.kind } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.from || query.to
      ? {
          occurredAt: {
            ...(query.from ? { gte: toDate(query.from) } : {}),
            ...(query.to ? { lte: toEndDate(query.to) } : {}),
          },
        }
      : {}),
  };
  const prisma = getPrisma();
  const [items, total] = await prisma.$transaction([
    prisma.businessTransaction.findMany({
      where,
      orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        inquiry: {
          select: {
            id: true,
            name: true,
            type: true,
            phone: true,
            area: true,
            serviceNeed: true,
            acType: true,
            capacity: true,
            units: true,
            productNameSnapshot: true,
          },
        },
        product: {
          select: { id: true, sku: true, name: true, brand: true, model: true },
        },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.businessTransaction.count({ where }),
  ]);
  return {
    items: items.map(serializeTransaction),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function updateTransaction(
  id: string,
  userId: string,
  input: unknown,
) {
  const data = transactionUpdateSchema.parse(input);
  const prisma = getPrisma();
  const current = await prisma.businessTransaction.findUnique({ where: { id } });
  if (!current) throw new ApiError(404, "TRANSACTION_NOT_FOUND", "Transaksi tidak ditemukan.");

  if (
    current.status === "CANCELLED" &&
    Object.keys(data).some((key) => key !== "internalNote" && key !== "status")
  ) {
    throw new ApiError(409, "TRANSACTION_CANCELLED", "Transaksi yang dibatalkan tidak dapat diubah.");
  }
  if (current.status === "CANCELLED" && data.status && data.status !== "CANCELLED") {
    throw new ApiError(409, "TRANSACTION_CANCELLED", "Transaksi yang dibatalkan tidak dapat diaktifkan kembali.");
  }

  const updated = await prisma.businessTransaction.update({
    where: { id },
    data: {
      ...(data.status ? { status: data.status } : {}),
      ...(data.date ? { occurredAt: toDate(data.date) } : {}),
      ...(data.amount !== undefined ? { amount: BigInt(data.amount) } : {}),
      ...(data.method !== undefined ? { method: data.method || null } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.internalNote !== undefined
        ? { internalNote: data.internalNote }
        : {}),
      updatedById: userId,
    },
  });
  return serializeTransaction(updated);
}

export async function getRevenueSummary(searchParams: URLSearchParams) {
  const query = transactionListQuerySchema
    .pick({ from: true, to: true })
    .parse(Object.fromEntries(searchParams.entries()));
  if (query.from && query.to && query.from > query.to) {
    throw new ApiError(400, "INVALID_DATE_RANGE", "Tanggal awal harus sebelum tanggal akhir.");
  }

  const grouped = await getPrisma().businessTransaction.groupBy({
    by: ["kind"],
    where: {
      status: { not: "CANCELLED" },
      ...(query.from || query.to
        ? {
            occurredAt: {
              ...(query.from ? { gte: toDate(query.from) } : {}),
              ...(query.to ? { lte: toEndDate(query.to) } : {}),
            },
          }
        : {}),
    },
    _sum: { amount: true },
  });

  return calculateRevenueSummary(
    grouped.map((item) => ({
      kind: item.kind,
      amount: item._sum.amount ?? BigInt(0),
    })),
  );
}
