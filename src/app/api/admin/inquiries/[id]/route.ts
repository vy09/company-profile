import {
  deleteInquiry,
  jsonError,
  jsonSuccess,
  updateInquiry,
} from "@dwi-teknik/backend";
import { requireAdmin } from "@/lib/auth";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAdmin(request);
    const { id } = await context.params;
    return jsonSuccess(
      await updateInquiry(id, await request.json()),
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    await requireAdmin(request);
    const { id } = await context.params;
    return jsonSuccess(await deleteInquiry(id));
  } catch (error) {
    return jsonError(error);
  }
}
