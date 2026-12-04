import { connection } from "next/server";
import {
  jsonError,
  jsonSuccess,
  listInquiries,
  listTransactionEligibleInquiries,
} from "@dwi-teknik/backend";
import { requireAdmin } from "@/lib/auth";

export async function GET(request: Request) {
  await connection();
  try {
    await requireAdmin(request);
    const searchParams = new URL(request.url).searchParams;
    return jsonSuccess(
      searchParams.get("transactionOptions") === "true"
        ? await listTransactionEligibleInquiries(searchParams)
        : await listInquiries(searchParams),
    );
  } catch (error) {
    return jsonError(error);
  }
}
