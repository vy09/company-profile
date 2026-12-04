import {
  ApiError,
  deleteProductImage,
  jsonError,
  jsonSuccess,
  updateProductImage,
} from "@dwi-teknik/backend";
import { requireAdmin } from "@/lib/auth";

type RouteContext = { params: Promise<{ id: string; imageId: string }> };

function assertUploadSize(request: Request) {
  const length = Number(request.headers.get("content-length"));
  if (Number.isFinite(length) && length > 6 * 1024 * 1024) {
    throw new ApiError(413, "UPLOAD_TOO_LARGE", "Ukuran upload maksimal 6 MB.");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAdmin(request);
    assertUploadSize(request);
    if (!request.headers.get("content-type")?.includes("multipart/form-data")) {
      return Response.json(
        {
          data: null,
          error: {
            code: "UNSUPPORTED_MEDIA_TYPE",
            message: "Gunakan multipart/form-data untuk memperbarui gambar.",
          },
        },
        { status: 415 },
      );
    }
    const { id, imageId } = await context.params;
    const result = await updateProductImage(
      id,
      imageId,
      await request.formData(),
    );
    return jsonSuccess(
      result,
      result.cleanupPending ? 202 : 200,
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    await requireAdmin(request);
    const { id, imageId } = await context.params;
    const result = await deleteProductImage(id, imageId);
    return jsonSuccess(result, result.cleanupPending ? 202 : 200);
  } catch (error) {
    return jsonError(error);
  }
}
