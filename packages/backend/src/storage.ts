import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, extname, resolve, sep } from "node:path";
import { ApiError } from "./errors";

const maxImageSize = 5 * 1024 * 1024;
const imageSignatures = {
  "image/jpeg": {
    extension: "jpg",
    matches: (bytes: Uint8Array) =>
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff,
  },
  "image/png": {
    extension: "png",
    matches: (bytes: Uint8Array) =>
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a,
  },
  "image/webp": {
    extension: "webp",
    matches: (bytes: Uint8Array) =>
      bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP",
  },
} as const;

let client: S3Client | undefined;
let localStorageNoticeLogged = false;

type S3StorageConfig = {
  driver: "s3";
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
};

type LocalStorageConfig = {
  driver: "local";
  root: string;
};

type StorageConfig = S3StorageConfig | LocalStorageConfig;

function isPlaceholder(value: string) {
  return /^(your[-_ ]|change[-_ ]?me$|replace[-_ ]?me$|example$|<.*>)/i.test(value);
}

function getS3StorageConfig(): S3StorageConfig {
  const endpoint = process.env.S3_ENDPOINT;
  const region = process.env.S3_REGION;
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;

  if (
    !endpoint ||
    !region ||
    !bucket ||
    !accessKeyId ||
    !secretAccessKey
  ) {
    throw new ApiError(
      503,
      "STORAGE_NOT_CONFIGURED",
      "Penyimpanan gambar belum dikonfigurasi. Lengkapi S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, dan S3_SECRET_ACCESS_KEY.",
    );
  }
  if (isPlaceholder(accessKeyId) || isPlaceholder(secretAccessKey)) {
    throw new ApiError(
      503,
      "STORAGE_CREDENTIALS_PLACEHOLDER",
      "Kredensial penyimpanan gambar masih berupa contoh. Isi S3_ACCESS_KEY_ID dan S3_SECRET_ACCESS_KEY dengan kredensial yang valid.",
    );
  }

  let endpointUrl: URL;
  try {
    endpointUrl = new URL(endpoint);
  } catch {
    throw new ApiError(
      503,
      "STORAGE_ENDPOINT_INVALID",
      "S3_ENDPOINT harus berupa URL yang valid.",
    );
  }
  if (!["http:", "https:"].includes(endpointUrl.protocol)) {
    throw new ApiError(
      503,
      "STORAGE_ENDPOINT_INVALID",
      "S3_ENDPOINT harus menggunakan HTTP atau HTTPS.",
    );
  }

  return {
    driver: "s3",
    endpoint: endpointUrl.toString(),
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
  };
}

function getStorageConfig(): StorageConfig {
  const requestedDriver = process.env.PRODUCT_IMAGE_STORAGE;
  const isProduction = process.env.NODE_ENV === "production";

  if (requestedDriver && requestedDriver !== "local" && requestedDriver !== "s3") {
    throw new ApiError(
      503,
      "STORAGE_DRIVER_INVALID",
      "PRODUCT_IMAGE_STORAGE hanya boleh bernilai local atau s3.",
    );
  }
  if (requestedDriver === "local") {
    if (isProduction) {
      throw new ApiError(
        503,
        "LOCAL_STORAGE_NOT_ALLOWED",
        "Penyimpanan lokal hanya tersedia untuk development. Gunakan S3 untuk production.",
      );
    }
    return {
      driver: "local",
      root: resolve(process.cwd(), ".local-storage", "product-images"),
    };
  }
  if (requestedDriver === "s3" || isProduction) {
    return getS3StorageConfig();
  }

  const credentials = [
    process.env.S3_ACCESS_KEY_ID,
    process.env.S3_SECRET_ACCESS_KEY,
  ].filter((value): value is string => Boolean(value));
  if (credentials.some((value) => !isPlaceholder(value))) {
    return getS3StorageConfig();
  }

  if (!localStorageNoticeLogged) {
    console.info(
      "S3 credentials are not configured; using local development storage for product images.",
    );
    localStorageNoticeLogged = true;
  }
  return {
    driver: "local",
    root: resolve(process.cwd(), ".local-storage", "product-images"),
  };
}

function getS3Client(config: S3StorageConfig) {
  if (client) return client;
  client = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  return client;
}

function assertValidObjectKey(objectKey: string) {
  if (
    !objectKey.startsWith("product-images/") ||
    objectKey.includes("..") ||
    objectKey.startsWith("/")
  ) {
    throw new ApiError(400, "INVALID_OBJECT_KEY", "Path gambar tidak valid.");
  }
}

function getLocalImagePath(config: LocalStorageConfig, objectKey: string) {
  assertValidObjectKey(objectKey);
  const filePath = resolve(config.root, objectKey.slice("product-images/".length));
  if (!filePath.startsWith(`${config.root}${sep}`)) {
    throw new ApiError(400, "INVALID_OBJECT_KEY", "Path gambar tidak valid.");
  }
  return filePath;
}

function isMissingFile(error: unknown) {
  return (
    error instanceof Error &&
    "code" in error &&
    error.code === "ENOENT"
  );
}

function contentTypeFromObjectKey(objectKey: string) {
  switch (extname(objectKey).toLowerCase()) {
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    default:
      return "application/octet-stream";
  }
}

export function validateImageBytes(contentType: string, bytes: Uint8Array) {
  if (bytes.length < 1 || bytes.length > maxImageSize) {
    throw new ApiError(400, "IMAGE_SIZE_INVALID", "Ukuran gambar maksimal 5 MB.");
  }
  const signature = imageSignatures[contentType as keyof typeof imageSignatures];
  if (!signature || !signature.matches(bytes)) {
    throw new ApiError(
      400,
      "INVALID_IMAGE",
      "Gunakan file JPEG, PNG, atau WebP yang valid.",
    );
  }
  return { extension: signature.extension, mimeType: contentType };
}

export async function uploadProductImage(
  productId: string,
  extension: string,
  mimeType: string,
  bytes: Uint8Array,
) {
  if (!/^[a-zA-Z0-9_-]{8,32}$/.test(productId)) {
    throw new ApiError(400, "INVALID_PRODUCT_ID", "ID produk tidak valid.");
  }
  const config = getStorageConfig();
  const objectKey = `product-images/${productId}/${randomUUID()}.${extension}`;
  if (config.driver === "local") {
    const filePath = getLocalImagePath(config, objectKey);
    try {
      await mkdir(dirname(filePath), { recursive: true });
      await writeFile(filePath, bytes, { flag: "wx" });
    } catch (error) {
      console.error("Local product image write failed", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
      throw new ApiError(
        500,
        "LOCAL_STORAGE_WRITE_FAILED",
        "Gambar tidak dapat disimpan ke penyimpanan lokal.",
      );
    }
    return objectKey;
  }

  try {
    await getS3Client(config).send(
      new PutObjectCommand({
        Bucket: config.bucket,
        Key: objectKey,
        Body: Buffer.from(bytes),
        ContentType: mimeType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
  } catch (error) {
    console.error("S3 product image upload failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    throw new ApiError(
      502,
      "STORAGE_UPLOAD_FAILED",
      "Penyimpanan menolak upload gambar. Periksa S3_ENDPOINT, S3_REGION, S3_BUCKET, dan kredensial akses.",
    );
  }
  return objectKey;
}

export function getProductImageUrl(
  productId: string,
  imageId: string,
  objectKey: string,
) {
  return `/api/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}?v=${encodeURIComponent(objectKey)}`;
}

export async function getProductImageObject(objectKey: string) {
  const config = getStorageConfig();
  if (config.driver === "local") {
    const filePath = getLocalImagePath(config, objectKey);
    let bytes: Buffer;
    try {
      bytes = await readFile(/*turbopackIgnore: true*/ filePath);
    } catch (error) {
      if (isMissingFile(error)) {
        throw new ApiError(404, "IMAGE_NOT_FOUND", "File gambar tidak ditemukan.");
      }
      throw error;
    }
    return {
      body: new globalThis.ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array(bytes));
          controller.close();
        },
      }),
      contentType: contentTypeFromObjectKey(objectKey),
    };
  }

  assertValidObjectKey(objectKey);
  const response = await getS3Client(config).send(
    new GetObjectCommand({ Bucket: config.bucket, Key: objectKey }),
  );
  if (!response.Body) {
    throw new ApiError(404, "IMAGE_NOT_FOUND", "File gambar tidak ditemukan.");
  }
  return {
    body: response.Body.transformToWebStream(),
    contentType: response.ContentType ?? "application/octet-stream",
  };
}

export async function deleteStorageObject(objectKey: string) {
  const config = getStorageConfig();
  if (config.driver === "local") {
    const filePath = getLocalImagePath(config, objectKey);
    try {
      await unlink(filePath);
    } catch (error) {
      if (!isMissingFile(error)) throw error;
    }
    return;
  }

  assertValidObjectKey(objectKey);
  await getS3Client(config).send(
    new DeleteObjectCommand({ Bucket: config.bucket, Key: objectKey }),
  );
}
