import { connection } from "next/server";
import {
  ApiError,
  createProductImage,
  jsonError,
  jsonSuccess,
  listProductImages,
} from "@dwi-teknik/backend";
import { requireAdmin } from "@/lib/auth";

type RouteContext = { params: Promise<{ id: string }> };

function assertUploadSize(request: Request) {
  const length = Number(request.headers.get("content-length"));
  if (Number.isFinite(length) && length > 6 * 1024 * 1024) {
    throw new ApiError(413, "UPLOAD_TOO_LARGE", "Ukuran upload maksimal 6 MB.");
  }
}

export async function GET(request: Request, context: RouteContext) {
  await connection();
  try {
    await requireAdmin(request);
    const { id } = await context.params;
    return jsonSuccess(await listProductImages(id));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    await requireAdmin(request);
    assertUploadSize(request);
    if (!request.headers.get("content-type")?.includes("multipart/form-data")) {
      return Response.json(
        {
          data: null,
          error: {
            code: "UNSUPPORTED_MEDIA_TYPE",
            message: "Gunakan multipart/form-data untuk mengunggah gambar.",
          },
        },
        { status: 415 },
      );
    }
    const { id } = await context.params;
    const image = await createProductImage(id, await request.formData());
    return jsonSuccess(image, 201);
  } catch (error) {
    return jsonError(error);
  }
}
