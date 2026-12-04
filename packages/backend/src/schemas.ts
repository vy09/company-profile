import { z } from "zod";

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Gunakan format tanggal YYYY-MM-DD.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Tanggal tidak valid.");

const phone = z
  .string()
  .trim()
  .min(8)
  .max(20)
  .regex(/^\+?[0-9][0-9 -]*[0-9]$/, "Nomor WhatsApp tidak valid.")
  .transform((value) => value.replace(/[ -]/g, ""));

const contact = {
  name: z.string().trim().min(2).max(100),
  phone,
  area: z.string().trim().min(2).max(150),
};

const serviceInquiry = z.object({
  type: z.literal("service"),
  ...contact,
  need: z.string().trim().min(2).max(120),
  acType: z.string().trim().min(2).max(80),
  capacity: z.number().min(0.5).max(50).multipleOf(0.5),
  units: z.number().int().min(1).max(100),
  date: dateOnly,
  notes: z.string().trim().max(2000).optional().default(""),
});

const productInquiry = z.object({
  type: z.literal("product"),
  ...contact,
  productId: z.string().min(8).max(32),
  installIncluded: z.boolean(),
  notes: z.string().trim().max(2000).optional().default(""),
});

const rentalInquiry = z.object({
  type: z.literal("rental"),
  ...contact,
  date: dateOnly,
  areaSqm: z.number().int().min(10).max(5000),
  venueType: z.enum(["Dalam ruang", "Outdoor / semi-outdoor"]),
  notes: z.string().trim().max(2000).optional().default(""),
});

export const inquirySchema = z.discriminatedUnion("type", [
  serviceInquiry,
  productInquiry,
  rentalInquiry,
]);

export const inquiryListQuerySchema = z.object({
  type: z.enum(["SERVICE", "PRODUCT", "RENTAL"]).optional(),
  status: z
    .enum(["NEW", "CONTACTED", "CONFIRMED", "COMPLETED", "CANCELLED"])
    .optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const inquiryUpdateSchema = z
  .object({
    status: z
      .enum(["NEW", "CONTACTED", "CONFIRMED", "COMPLETED", "CANCELLED"])
      .optional(),
    internalNote: z.string().trim().max(4000).nullable().optional(),
  })
  .refine(
    (value) => value.status !== undefined || value.internalNote !== undefined,
    "Sediakan status atau catatan internal.",
  );

export const transactionKindSchema = z.enum([
  "SERVICE_INCOME",
  "PRODUCT_SALE_INCOME",
  "AC_PURCHASE_EXPENSE",
  "PARTS_PURCHASE_EXPENSE",
  "STORE_EXPENSE",
]);

export const transactionStatusSchema = z.enum([
  "RECORDED",
  "PAID",
  "CANCELLED",
]);

export const transactionCreateSchema = z.object({
  kind: transactionKindSchema,
  status: transactionStatusSchema.default("RECORDED"),
  date: dateOnly,
  amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  method: z.string().trim().max(80).optional().default(""),
  description: z.string().trim().min(3).max(300),
  internalNote: z.string().trim().max(4000).optional().default(""),
  inquiryId: z.string().min(8).max(32).nullable().optional(),
  productId: z.string().min(8).max(32).nullable().optional(),
});

export const transactionUpdateSchema = z
  .object({
    status: transactionStatusSchema.optional(),
    date: dateOnly.optional(),
    amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
    method: z.string().trim().max(80).nullable().optional(),
    description: z.string().trim().min(3).max(300).optional(),
    internalNote: z.string().trim().max(4000).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Tidak ada data untuk diubah.");

export const transactionListQuerySchema = z.object({
  kind: transactionKindSchema.optional(),
  status: transactionStatusSchema.optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const productImageMetadataSchema = z.object({
  altText: z.string().trim().min(3).max(180),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
  isPrimary: z
    .union([z.boolean(), z.literal("true"), z.literal("false")])
    .transform((value) => value === true || value === "true")
    .default(false),
});

export const productFilterSchema = z.object({
  condition: z.enum(["NEW", "SECOND"]).optional(),
  capacity: z.coerce.number().min(0.5).max(50).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(100),
});

const productFields = {
  sku: z.string().trim().min(2).max(191),
  brand: z.string().trim().min(2).max(80),
  name: z.string().trim().min(3).max(120),
  model: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(2000),
  condition: z.enum(["NEW", "SECOND"]),
  capacity: z.string().trim().min(2).max(40),
  pk: z.number().min(0.5).max(50).multipleOf(0.5),
  price: z.number().int().positive().max(2_147_483_647),
  energy: z.string().trim().min(2).max(120),
  warranty: z.string().trim().min(2).max(120),
  tone: z.enum(["white", "soft", "blue"]),
  stockStatus: z.enum(["AVAILABLE", "OUT_OF_STOCK", "INQUIRY_ONLY"]),
  isActive: z.boolean(),
};

export const productCreateSchema = z.object(productFields);

export const productUpdateSchema = z
  .object(productFields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Tidak ada data untuk diubah.");

export const adminProductListQuerySchema = productFilterSchema.extend({
  search: z.string().trim().max(100).optional(),
  active: z.enum(["true", "false"]).optional(),
});

export type InquiryInput = z.infer<typeof inquirySchema>;
export type TransactionCreateInput = z.infer<typeof transactionCreateSchema>;
export type TransactionUpdateInput = z.infer<typeof transactionUpdateSchema>;
export type ProductCreateInput = z.infer<typeof productCreateSchema>;

export function toDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

export function toEndDate(value: string) {
  return new Date(`${value}T23:59:59.999Z`);
}
