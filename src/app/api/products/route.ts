import { connection } from "next/server";
import {
  jsonError,
  jsonSuccess,
  listPublicProducts,
} from "@dwi-teknik/backend";

export async function GET(request: Request) {
  await connection();
  try {
    const products = await listPublicProducts(
      new URL(request.url).searchParams,
    );
    return jsonSuccess(products);
  } catch (error) {
    return jsonError(error);
  }
}
