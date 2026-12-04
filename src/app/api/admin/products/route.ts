import { connection } from "next/server";
import {
  createProduct,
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
    return jsonSuccess(await createProduct(await request.json()), 201);
  } catch (error) {
    return jsonError(error);
  }
}
