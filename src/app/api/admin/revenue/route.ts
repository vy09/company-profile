import { connection } from "next/server";
import {
  getRevenueSummary,
  jsonError,
  jsonSuccess,
} from "@dwi-teknik/backend";
import { requireAdmin } from "@/lib/auth";

export async function GET(request: Request) {
  await connection();
  try {
    const admin = await requireAdmin(request);
    const summary = await getRevenueSummary(new URL(request.url).searchParams);
    if (admin.role === "admin") {
      return jsonSuccess({
        serviceIncome: summary.serviceIncome,
        salesIncome: summary.salesIncome,
        acPurchases: summary.acPurchases,
        partsPurchases: summary.partsPurchases,
        storeExpenses: summary.storeExpenses,
        totalIncome: summary.totalIncome,
        totalExpenses: summary.totalExpenses,
      });
    }
    return jsonSuccess(summary);
  } catch (error) {
    return jsonError(error);
  }
}
