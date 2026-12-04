import {
  jsonError,
  jsonSuccess,
  processPendingStorageCleanup,
} from "@dwi-teknik/backend";
import { requireAdmin } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    return jsonSuccess(await processPendingStorageCleanup());
  } catch (error) {
    return jsonError(error);
  }
}
