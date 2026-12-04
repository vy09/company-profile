import { connection } from "next/server";
import {
  createTransaction,
  jsonError,
  jsonSuccess,
  listTransactions,
} from "@dwi-teknik/backend";
import { requireAdmin } from "@/lib/auth";

export async function GET(request: Request) {
  await connection();
  try {
    await requireAdmin(request);
    return jsonSuccess(await listTransactions(new URL(request.url).searchParams));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const transaction = await createTransaction(
      admin.id,
      await request.json(),
    );
    return jsonSuccess(transaction, 201);
  } catch (error) {
    return jsonError(error);
  }
}
