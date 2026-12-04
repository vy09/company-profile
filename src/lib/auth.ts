import { admin } from "better-auth/plugins";
import { adminAc, userAc } from "better-auth/plugins/admin/access";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { getPrisma, ApiError } from "@dwi-teknik/backend";
import { isAdminRole } from "./admin-roles";

function createAuth() {
  const baseURL = process.env.BETTER_AUTH_URL;
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!baseURL || !secret) {
    throw new Error("BETTER_AUTH_URL and BETTER_AUTH_SECRET are required.");
  }

  const trustedOrigins = process.env.BETTER_AUTH_TRUSTED_ORIGINS
    ?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return betterAuth({
    appName: "Dwi Teknik",
    baseURL,
    secret,
    ...(trustedOrigins?.length ? { trustedOrigins } : {}),
    database: prismaAdapter(getPrisma(), { provider: "mysql" }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
    },
    session: {
      expiresIn: 60 * 60 * 12,
      updateAge: 60 * 30,
    },
    rateLimit: {
      enabled: true,
      window: 10,
      max: 100,
    },
    plugins: [
      admin({
        roles: {
          admin: userAc,
          user: userAc,
          super_admin: adminAc,
        },
        adminRoles: ["super_admin"],
      }),
      nextCookies(),
    ],
  });
}

type AuthInstance = ReturnType<typeof createAuth>;
let authInstance: AuthInstance | undefined;

export function getAuth(): AuthInstance {
  if (authInstance) return authInstance;
  authInstance = createAuth();
  return authInstance;
}

export async function requireAdmin(request: Request) {
  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session) {
    throw new ApiError(401, "UNAUTHENTICATED", "Silakan login sebagai admin.");
  }
  if (!isAdminRole(session.user.role)) {
    throw new ApiError(403, "FORBIDDEN", "Akses ini hanya untuk admin.");
  }
  return { id: session.user.id, role: session.user.role };
}
