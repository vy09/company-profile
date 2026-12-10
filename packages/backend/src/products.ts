import { randomUUID } from "node:crypto";
import { getPrisma } from "./client";
import { ApiError } from "./errors";
import {
  adminProductListQuerySchema,
  productCreateSchema,
  productFilterSchema,
  productImageMetadataSchema,
  productUpdateSchema,
} from "./schemas";
import {
  deleteStorageObject,
  getProductImageUrl,
  getProductImageObject,
  uploadProductImage,
  validateImageBytes,
} from "./storage";

function serializeProduct<T extends { condition: string; pk: unknown }>(
  product: T,
): Omit<T, "condition" | "pk"> & {
  condition: "Baru" | "Second";
  pk: number;
} {
  const condition = product.condition === "NEW" ? "Baru" : "Second";
  return {
    ...product,
    condition,
    pk: Number(product.pk),
  };
}

function isUniqueConstraintError(error: unknown) {
  return (
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    error.code === "P2002"
  );
}

export async function listPublicProducts(searchParams: URLSearchParams) {
  const query = productFilterSchema.parse(
    Object.fromEntries(searchParams.entries()),
  );
  const prisma = getPrisma();
  const where = {
    isActive: true,
    ...(query.condition ? { condition: query.condition } : {}),
    ...(query.capacity ? { pk: query.capacity } : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: [
        { updatedAt: "desc" },
        { brand: "asc" },
        { name: "asc" },
      ],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          select: {
            id: true,
            publicUrl: true,
            altText: true,
            sortOrder: true,
            isPrimary: true,
          },
        },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items: items.map(serializeProduct),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function listAdminProducts(searchParams: URLSearchParams) {
  const query = adminProductListQuerySchema.parse(
    Object.fromEntries(searchParams.entries()),
  );
  const where = {
    ...(query.condition ? { condition: query.condition } : {}),
    ...(query.capacity ? { pk: query.capacity } : {}),
    ...(query.active ? { isActive: query.active === "true" } : {}),
    ...(query.search
      ? {
          OR: [
            { sku: { contains: query.search } },
            { brand: { contains: query.search } },
            { name: { contains: query.search } },
            { model: { contains: query.search } },
          ],
        }
      : {}),
  };
  const prisma = getPrisma();
  const [items, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: [{ isActive: "desc" }, { brand: "asc" }, { name: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
        },
      },
    }),
    prisma.product.count({ where }),
  ]);
  return {
    items: items.map(serializeProduct),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function createProduct(input: unknown) {
  const data = productCreateSchema.parse(input);
  try {
    const product = await getPrisma().product.create({
      data,
      include: {
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
        },
      },
    });
    return serializeProduct(product);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(409, "PRODUCT_SKU_EXISTS", "SKU produk sudah digunakan.");
    }
    throw error;
  }
}

export async function updateProduct(id: string, input: unknown) {
  const data = productUpdateSchema.parse(input);
  try {
    const product = await getPrisma().product.update({
      where: { id },
      data,
      include: {
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
        },
      },
    });
    return serializeProduct(product);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(409, "PRODUCT_SKU_EXISTS", "SKU produk sudah digunakan.");
    }
    if (
      error !== null &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2025"
    ) {
      throw new ApiError(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");
    }
    throw error;
  }
}

export async function deleteProduct(id: string) {
  const prisma = getPrisma();
  const product = await prisma.product.findUnique({
    where: { id },
    select: { id: true, images: { select: { objectKey: true } } },
  });
  if (!product) {
    throw new ApiError(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");
  }

  await prisma.$transaction(async (transaction) => {
    for (const image of product.images) {
      await transaction.storageCleanupTask.upsert({
        where: { objectKey: image.objectKey },
        create: {
          objectKey: image.objectKey,
          lastError: "CLEANUP_PENDING",
        },
        update: { lastError: "CLEANUP_PENDING", nextAttempt: new Date() },
      });
    }
    await transaction.product.delete({ where: { id } });
  });

  let cleanupPending = false;
  for (const image of product.images) {
    if (!(await processStorageCleanup(image.objectKey))) cleanupPending = true;
  }
  return { deleted: true, cleanupPending };
}

async function requireProduct(productId: string) {
  const product = await getPrisma().product.findUnique({
    where: { id: productId },
    select: { id: true },
  });
  if (!product) throw new ApiError(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");
  return product;
}

function getFileFromForm(form: FormData) {
  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new ApiError(400, "IMAGE_REQUIRED", "Pilih file gambar terlebih dahulu.");
  }
  if (file.size < 1 || file.size > 5 * 1024 * 1024) {
    throw new ApiError(400, "IMAGE_SIZE_INVALID", "Ukuran gambar maksimal 5 MB.");
  }
  return file;
}

function metadataFromForm(
  form: FormData,
  fallback: { altText: string; sortOrder: number; isPrimary: boolean },
) {
  const altText = form.get("altText");
  const sortOrder = form.get("sortOrder");
  const isPrimary = form.get("isPrimary");
  return {
    altText: typeof altText === "string" ? altText : fallback.altText,
    sortOrder:
      typeof sortOrder === "string" ? sortOrder : String(fallback.sortOrder),
    isPrimary:
      typeof isPrimary === "string" ? isPrimary : String(fallback.isPrimary),
  };
}

const requiredImageViews = [
  { sortOrder: 0, label: "tampak depan", field: "front" },
  { sortOrder: 1, label: "tampak belakang", field: "back" },
  { sortOrder: 2, label: "detail produk", field: "detail" },
] as const;

function getImageFile(form: FormData, field: string) {
  const file = form.get(field);
  if (!(file instanceof File)) {
    throw new ApiError(
      400,
      "PRODUCT_IMAGE_REQUIRED",
      `Foto ${requiredImageViews.find((view) => view.field === field)?.label ?? field} wajib diunggah.`,
    );
  }
  return file;
}

async function scheduleCleanup(objectKey: string) {
  const prisma = getPrisma();
  return prisma.storageCleanupTask.upsert({
    where: { objectKey },
    create: { objectKey, lastError: "CLEANUP_PENDING" },
    update: { lastError: "CLEANUP_PENDING", nextAttempt: new Date() },
  });
}

export async function createProductWithImages(
  input: unknown,
  form: FormData,
) {
  const data = productCreateSchema.parse(input);
  const images = await Promise.all(
    requiredImageViews.map(async (view) => {
      const file = getImageFile(form, view.field);
      if (file.size < 1 || file.size > 5 * 1024 * 1024) {
        throw new ApiError(
          400,
          "IMAGE_SIZE_INVALID",
          `Ukuran foto ${view.label} harus lebih dari 0 dan maksimal 5 MB.`,
        );
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const validated = validateImageBytes(file.type, bytes);
      return {
        ...view,
        bytes,
        ...validated,
        altText: `${data.name} - ${view.label}`,
        id: randomUUID(),
      };
    }),
  );
  const product = await createProduct(data);
  const uploadedObjects: string[] = [];

  try {
    const records = [];
    for (const image of images) {
      const objectKey = await uploadProductImage(
        product.id,
        image.extension,
        image.mimeType,
        image.bytes,
      );
      uploadedObjects.push(objectKey);
      records.push({
        id: image.id,
        productId: product.id,
        objectKey,
        publicUrl: getProductImageUrl(product.id, image.id, objectKey),
        altText: image.altText,
        sortOrder: image.sortOrder,
        isPrimary: image.sortOrder === 0,
      });
    }

    const prisma = getPrisma();
    await prisma.$transaction(
      records.map((record) =>
        prisma.productImage.create({ data: record }),
      ),
    );
    const savedProduct = await prisma.product.findUnique({
      where: { id: product.id },
      include: {
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
        },
      },
    });
    if (!savedProduct) {
      throw new ApiError(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");
    }
    return serializeProduct(savedProduct);
  } catch (error) {
    await Promise.all(uploadedObjects.map(scheduleCleanup));
    await getPrisma().product.delete({ where: { id: product.id } });
    throw error;
  }
}

export async function listProductImages(productId: string) {
  await requireProduct(productId);
  return getPrisma().productImage.findMany({
    where: { productId },
    orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
  });
}

export async function readActiveProductImage(productId: string, imageId: string) {
  const image = await getPrisma().productImage.findFirst({
    where: {
      id: imageId,
      productId,
      product: { isActive: true },
    },
    select: { objectKey: true },
  });
  if (!image) throw new ApiError(404, "IMAGE_NOT_FOUND", "Gambar produk tidak ditemukan.");
  return getProductImageObject(image.objectKey);
}

export async function createProductImage(productId: string, form: FormData) {
  await requireProduct(productId);
  const file = getFileFromForm(form);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = validateImageBytes(file.type, bytes);
  const { altText, sortOrder, isPrimary } = metadataFromForm(form, {
    altText: file.name,
    sortOrder: 0,
    isPrimary: false,
  });
  const metadata = productImageMetadataSchema.parse({
    altText,
    sortOrder,
    isPrimary,
  });
  if (metadata.sortOrder <= 2) {
    const existingViewImage = await getPrisma().productImage.findFirst({
      where: { productId, sortOrder: metadata.sortOrder },
      select: { id: true },
    });
    if (existingViewImage) {
      throw new ApiError(
        409,
        "PRODUCT_IMAGE_VIEW_EXISTS",
        "Foto untuk tampilan tersebut sudah ada. Gunakan fitur ganti foto.",
      );
    }
  }
  const objectKey = await uploadProductImage(productId, image.extension, image.mimeType, bytes);
  const imageId = randomUUID();

  try {
    const prisma = getPrisma();
    return await prisma.$transaction(async (transaction) => {
      if (metadata.sortOrder === 0) {
        await transaction.productImage.updateMany({
          where: { productId },
          data: { isPrimary: false },
        });
      }
      await transaction.product.update({
        where: { id: productId },
        data: { updatedAt: new Date() },
      });
      return transaction.productImage.create({
        data: {
          id: imageId,
          productId,
          objectKey,
          publicUrl: getProductImageUrl(productId, imageId, objectKey),
          altText: metadata.altText,
          sortOrder: metadata.sortOrder,
          isPrimary: metadata.sortOrder === 0,
        },
      });
    });
  } catch (error) {
    await scheduleCleanup(objectKey);
    throw error;
  }
}

export async function updateProductImage(
  productId: string,
  imageId: string,
  form: FormData,
) {
  const prisma = getPrisma();
  const current = await prisma.productImage.findFirst({
    where: { id: imageId, productId },
  });
  if (!current) throw new ApiError(404, "IMAGE_NOT_FOUND", "Gambar produk tidak ditemukan.");

  const hasFile = form.has("file");
  const file = hasFile ? getFileFromForm(form) : null;
  const metadata = productImageMetadataSchema.parse(
    metadataFromForm(form, {
      altText: current.altText,
      sortOrder: current.sortOrder,
      isPrimary: current.isPrimary,
    }),
  );
  if (
    (current.sortOrder <= 2 && metadata.sortOrder !== current.sortOrder) ||
    (current.sortOrder > 2 && metadata.sortOrder <= 2)
  ) {
    throw new ApiError(
      400,
      "PRODUCT_IMAGE_VIEW_IMMUTABLE",
      "Urutan tiga foto wajib tidak dapat diubah. Ganti foto dari form edit produk.",
    );
  }
  let newObjectKey: string | null = null;
  let newPublicUrl = current.publicUrl;

  if (file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const image = validateImageBytes(file.type, bytes);
    newObjectKey = await uploadProductImage(
      productId,
      image.extension,
      image.mimeType,
      bytes,
    );
    newPublicUrl = getProductImageUrl(productId, imageId, newObjectKey);
  }

  try {
    const updated = await prisma.$transaction(async (transaction) => {
      if (current.sortOrder === 0) {
        await transaction.productImage.updateMany({
          where: { productId, id: { not: imageId } },
          data: { isPrimary: false },
        });
      }
      const result = await transaction.productImage.update({
        where: { id: imageId },
        data: {
          ...(newObjectKey ? { objectKey: newObjectKey, publicUrl: newPublicUrl } : {}),
          altText: metadata.altText,
          sortOrder: metadata.sortOrder,
          isPrimary:
            current.sortOrder <= 2
              ? current.sortOrder === 0
              : false,
        },
      });
      await transaction.product.update({
        where: { id: productId },
        data: { updatedAt: new Date() },
      });
      if (newObjectKey) {
        await transaction.storageCleanupTask.upsert({
          where: { objectKey: current.objectKey },
          create: {
            objectKey: current.objectKey,
            lastError: "CLEANUP_PENDING",
          },
          update: { lastError: "CLEANUP_PENDING", nextAttempt: new Date() },
        });
      }
      return result;
    });
    const cleanupPending = newObjectKey
      ? !(await processStorageCleanup(current.objectKey))
      : false;
    return { image: updated, cleanupPending };
  } catch (error) {
    if (newObjectKey) await scheduleCleanup(newObjectKey);
    throw error;
  }
}

export async function deleteProductImage(productId: string, imageId: string) {
  const prisma = getPrisma();
  const image = await prisma.productImage.findFirst({
    where: { id: imageId, productId },
    select: { id: true, objectKey: true, sortOrder: true },
  });
  if (!image) throw new ApiError(404, "IMAGE_NOT_FOUND", "Gambar produk tidak ditemukan.");
  if (image.sortOrder <= 2) {
    throw new ApiError(
      409,
      "PRODUCT_IMAGE_REQUIRED",
      "Foto tampak depan, belakang, dan detail wajib ada. Ganti fotonya dari form edit produk.",
    );
  }

  await prisma.$transaction([
    prisma.storageCleanupTask.upsert({
      where: { objectKey: image.objectKey },
      create: { objectKey: image.objectKey, lastError: "CLEANUP_PENDING" },
      update: { lastError: "CLEANUP_PENDING", nextAttempt: new Date() },
    }),
    prisma.productImage.delete({ where: { id: imageId } }),
    prisma.product.update({
      where: { id: productId },
      data: { updatedAt: new Date() },
    }),
  ]);

  return { deleted: true, cleanupPending: !(await processStorageCleanup(image.objectKey)) };
}

export async function processStorageCleanup(objectKey: string) {
  const prisma = getPrisma();
  const task = await prisma.storageCleanupTask.findUnique({ where: { objectKey } });
  if (!task) return true;

  try {
    await deleteStorageObject(task.objectKey);
    await prisma.storageCleanupTask.delete({ where: { id: task.id } });
    return true;
  } catch {
    await prisma.storageCleanupTask.update({
      where: { id: task.id },
      data: {
        attempts: { increment: 1 },
        lastError: "STORAGE_DELETE_FAILED",
        nextAttempt: new Date(Date.now() + Math.min(task.attempts + 1, 8) * 60_000),
      },
    });
    return false;
  }
}

export async function processPendingStorageCleanup() {
  const tasks = await getPrisma().storageCleanupTask.findMany({
    where: { nextAttempt: { lte: new Date() } },
    orderBy: { createdAt: "asc" },
    take: 100,
  });
  let cleaned = 0;
  for (const task of tasks) {
    if (await processStorageCleanup(task.objectKey)) cleaned += 1;
  }
  return { attempted: tasks.length, cleaned };
}

