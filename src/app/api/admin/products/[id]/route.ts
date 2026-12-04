import {
  deleteProduct,
  jsonError,
  jsonSuccess,
  updateProduct,
} from "@dwi-teknik/backend";
import { requireAdmin } from "@/lib/auth";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(
  request: Request,
  context: RouteContext,
) {
  try {
    await requireAdmin(request);
    const { id } = await context.params;
    return jsonSuccess(await updateProduct(id, await request.json()));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    await requireAdmin(request);
    const { id } = await context.params;
    const result = await deleteProduct(id);
    return jsonSuccess(result, result.cleanupPending ? 202 : 200);
  } catch (error) {
    return jsonError(error);
  }
}
