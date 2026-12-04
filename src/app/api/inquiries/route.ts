import {
  createInquiry,
  enforceRateLimit,
  jsonError,
  jsonSuccess,
} from "@dwi-teknik/backend";
import { inquirySchema } from "@dwi-teknik/backend/schemas";

export async function POST(request: Request) {
  try {
    await enforceRateLimit(request, "public-inquiry", 5, 15 * 60 * 1000);
    const input = inquirySchema.parse(await request.json());
    const inquiry = await createInquiry(input);
    return jsonSuccess(
      { id: inquiry.id, type: inquiry.type, status: inquiry.status },
      201,
    );
  } catch (error) {
    return jsonError(error);
  }
}
