import { createHash } from "node:crypto";
import { getPrisma } from "./client";
import { ApiError } from "./errors";

export async function enforceRateLimit(
  request: Request,
  scope: string,
  limit: number,
  windowMs: number,
) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const ip =
    forwardedFor?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown";
  const key = createHash("sha256").update(`${scope}:${ip}`).digest("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowMs);
  const prisma = getPrisma();

  await prisma.rateLimitBucket.deleteMany({ where: { expiresAt: { lte: now } } });
  await prisma.$executeRaw`
    INSERT INTO \`RateLimitBucket\` (\`key\`, \`count\`, \`expiresAt\`, \`updatedAt\`)
    VALUES (${key}, 1, ${expiresAt}, ${now})
    ON DUPLICATE KEY UPDATE
      \`count\` = IF(\`expiresAt\` <= ${now}, 1, LEAST(\`count\` + 1, ${limit + 1})),
      \`expiresAt\` = IF(\`expiresAt\` <= ${now}, ${expiresAt}, \`expiresAt\`),
      \`updatedAt\` = ${now}
  `;
  const bucket = await prisma.rateLimitBucket.findUnique({
    where: { key },
    select: { count: true },
  });

  if (!bucket || bucket.count > limit) {
    throw new ApiError(429, "RATE_LIMITED", "Terlalu banyak permintaan. Coba lagi nanti.");
  }
}
