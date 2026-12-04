import {
  jsonError,
  jsonSuccess,
  updateTransaction,
} from "@dwi-teknik/backend";
import { requireAdmin } from "@/lib/auth";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const admin = await requireAdmin(request);
    const { id } = await context.params;
    return jsonSuccess(
      await updateTransaction(
        id,
        admin.id,
        await request.json(),
      ),
    );
  } catch (error) {
    return jsonError(error);
  }
}
