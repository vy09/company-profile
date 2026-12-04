import { connection } from "next/server";
import {
  jsonError,
  readActiveProductImage,
} from "@dwi-teknik/backend";

type RouteContext = { params: Promise<{ id: string; imageId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  await connection();
  try {
    const { id, imageId } = await context.params;
    const image = await readActiveProductImage(id, imageId);
    return new Response(image.body, {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": image.contentType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
