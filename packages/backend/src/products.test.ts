import { beforeEach, describe, expect, it, vi } from "vitest";

const { productCreate, getPrismaMock } = vi.hoisted(() => ({
  productCreate: vi.fn(),
  getPrismaMock: vi.fn(),
}));

vi.mock("./client", () => ({ getPrisma: getPrismaMock }));

import { createProductWithImages } from "./products";

const validProduct = {
  sku: "AC-001",
  brand: "AC",
  name: "Unit AC",
  model: "Model-1",
  description: "Unit pendingin ruangan.",
  condition: "NEW",
  capacity: "1 PK",
  pk: 1,
  price: 1000000,
  energy: "R32",
  warranty: "Garansi resmi",
  tone: "white",
  stockStatus: "AVAILABLE",
  isActive: true,
};

function createImageForm(missingView?: string) {
  const form = new FormData();
  const pngSignature = Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  for (const view of ["front", "back", "detail"]) {
    if (view === missingView) continue;
    form.set(view, new File([pngSignature], `${view}.png`, { type: "image/png" }));
  }
  return form;
}

describe("product image requirements", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getPrismaMock.mockReturnValue({
      product: { create: productCreate },
    });
  });

  it.each([
    ["front", "tampak depan"],
    ["back", "tampak belakang"],
    ["detail", "detail produk"],
  ] as const)("rejects product creation when the %s photo is missing", async (view, label) => {
    await expect(
      createProductWithImages(validProduct, createImageForm(view)),
    ).rejects.toMatchObject({
      code: "PRODUCT_IMAGE_REQUIRED",
      message: expect.stringContaining(label),
    });
    expect(productCreate).not.toHaveBeenCalled();
  });
});
