import { getPrisma } from "./client";
import { ApiError } from "./errors";
import {
  type InquiryInput,
  inquiryListQuerySchema,
  inquiryUpdateSchema,
  toDate,
} from "./schemas";

const TRANSACTION_INQUIRY_STATUSES = ["NEW", "CONTACTED", "CONFIRMED"] as const;

export async function createInquiry(input: InquiryInput) {
  const prisma = getPrisma();
  const common = {
    name: input.name,
    phone: input.phone,
    area: input.area,
    customerNote: input.notes,
  };

  if (input.type === "service") {
    return prisma.inquiry.create({
      data: {
        ...common,
        type: "SERVICE",
        serviceNeed: input.need,
        acType: input.acType,
        capacity: input.capacity,
        units: input.units,
        requestedDate: toDate(input.date),
      },
    });
  }

  if (input.type === "product") {
    const product = await prisma.product.findFirst({
      where: { id: input.productId, isActive: true },
      select: { id: true, name: true },
    });
    if (!product) throw new ApiError(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");

    return prisma.inquiry.create({
      data: {
        ...common,
        type: "PRODUCT",
        productId: product.id,
        productNameSnapshot: product.name,
        installIncluded: input.installIncluded,
      },
    });
  }

  const recommendedUnits =
    input.venueType === "Dalam ruang"
      ? Math.max(1, Math.ceil(input.areaSqm / 45))
      : Math.max(1, Math.ceil(input.areaSqm / 30));

  return prisma.inquiry.create({
    data: {
      ...common,
      type: "RENTAL",
      requestedDate: toDate(input.date),
      eventAreaSqm: input.areaSqm,
      venueType: input.venueType,
      recommendedUnits,
    },
  });
}

export async function listInquiries(searchParams: URLSearchParams) {
  const query = inquiryListQuerySchema.parse(
    Object.fromEntries(searchParams.entries()),
  );
  if (query.from && query.to && query.from > query.to) {
    throw new ApiError(400, "INVALID_DATE_RANGE", "Tanggal awal harus sebelum tanggal akhir.");
  }

  const prisma = getPrisma();
  const where = {
    ...(query.type ? { type: query.type } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.from || query.to
      ? {
          createdAt: {
            ...(query.from ? { gte: toDate(query.from) } : {}),
            ...(query.to ? { lte: new Date(`${query.to}T23:59:59.999Z`) } : {}),
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search } },
            { phone: { contains: query.search } },
            { area: { contains: query.search } },
            { serviceNeed: { contains: query.search } },
            { productNameSnapshot: { contains: query.search } },
          ],
        }
      : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.inquiry.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: { product: { select: { id: true, sku: true, name: true } } },
    }),
    prisma.inquiry.count({ where }),
  ]);

  return { items, total, page: query.page, pageSize: query.pageSize };
}

export async function listTransactionEligibleInquiries(
  searchParams: URLSearchParams,
) {
  const query = inquiryListQuerySchema
    .pick({ page: true, pageSize: true })
    .parse(Object.fromEntries(searchParams.entries()));
  const where = {
    status: { in: [...TRANSACTION_INQUIRY_STATUSES] },
    transactions: { none: { status: "PAID" as const } },
  };
  const prisma = getPrisma();
  const [items, total] = await prisma.$transaction([
    prisma.inquiry.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: { product: { select: { id: true, sku: true, name: true } } },
    }),
    prisma.inquiry.count({ where }),
  ]);
  return { items, total, page: query.page, pageSize: query.pageSize };
}

export async function updateInquiry(id: string, input: unknown) {
  const data = inquiryUpdateSchema.parse(input);
  const prisma = getPrisma();
  const existing = await prisma.inquiry.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!existing) throw new ApiError(404, "INQUIRY_NOT_FOUND", "Permintaan tidak ditemukan.");

  return prisma.inquiry.update({ where: { id }, data });
}

export async function deleteInquiry(id: string) {
  const prisma = getPrisma();
  const existing = await prisma.inquiry.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) throw new ApiError(404, "INQUIRY_NOT_FOUND", "Permintaan tidak ditemukan.");

  await prisma.inquiry.delete({ where: { id } });
  return { id: existing.id, deleted: true };
}
