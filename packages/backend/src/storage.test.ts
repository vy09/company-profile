import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteStorageObject,
  getProductImageObject,
  uploadProductImage,
} from "./storage";

let uploadedObjectKey: string | null = null;

describe("local product image storage", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("PRODUCT_IMAGE_STORAGE", "");
    vi.stubEnv("S3_ACCESS_KEY_ID", "replace-me");
    vi.stubEnv("S3_SECRET_ACCESS_KEY", "replace-me");
  });

  afterEach(async () => {
    if (uploadedObjectKey) {
      await deleteStorageObject(uploadedObjectKey);
      uploadedObjectKey = null;
    }
    vi.unstubAllEnvs();
  });

  it("uses local storage in development when S3 credentials are placeholders", async () => {
    const bytes = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    uploadedObjectKey = await uploadProductImage(
      "product-123456",
      "png",
      "image/png",
      bytes,
    );

    const image = await getProductImageObject(uploadedObjectKey);
    const body = await new Response(image.body).arrayBuffer();

    expect(image.contentType).toBe("image/png");
    expect(new Uint8Array(body)).toEqual(bytes);
  });

  it("rejects local image storage in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PRODUCT_IMAGE_STORAGE", "local");

    await expect(
      uploadProductImage(
        "product-123456",
        "png",
        "image/png",
        Uint8Array.of(1),
      ),
    ).rejects.toMatchObject({
      code: "LOCAL_STORAGE_NOT_ALLOWED",
    });
  });
});
