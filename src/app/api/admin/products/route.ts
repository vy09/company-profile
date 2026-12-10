import { connection } from "next/server";
import {
  ApiError,
  createProductWithImages,
  jsonError,
  jsonSuccess,
  listAdminProducts,
} from "@dwi-teknik/backend";
import { requireAdmin } from "@/lib/auth";

export async function GET(request: Request) {
  await connection();
  try {
    await requireAdmin(request);
    return jsonSuccess(
      await listAdminProducts(new URL(request.url).searchParams),
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const contentLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > 16 * 1024 * 1024) {
      throw new ApiError(413, "UPLOAD_TOO_LARGE", "Ukuran total gambar maksimal 15 MB.");
    }
    if (!request.headers.get("content-type")?.includes("multipart/form-data")) {
      throw new ApiError(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Kirim data produk dan tiga foto wajib menggunakan multipart/form-data.",
      );
    }
    const form = await request.formData();
    const product = form.get("product");
    if (typeof product !== "string") {
      throw new ApiError(400, "PRODUCT_DATA_REQUIRED", "Data produk wajib disertakan.");
    }
    return jsonSuccess(
      await createProductWithImages(JSON.parse(product), form),
      201,
    );
  } catch (error) {
    return jsonError(error);
  }
}
