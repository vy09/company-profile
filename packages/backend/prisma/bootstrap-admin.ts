import { randomUUID } from "node:crypto";
import "./load-env";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin } from "better-auth/plugins";
import { adminAc, userAc } from "better-auth/plugins/admin/access";
import { createMysqlAdapter } from "../src/mysql-adapter";
import { PrismaClient } from "../src/generated/prisma/client";

function requiredEnvironmentValue(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} before bootstrapping admin accounts.`);
  return value;
}

const connectionString = requiredEnvironmentValue("DATABASE_URL");
const baseURL = requiredEnvironmentValue("BETTER_AUTH_URL");
const secret = requiredEnvironmentValue("BETTER_AUTH_SECRET");

const accounts = [
  {
    email: requiredEnvironmentValue("BOOTSTRAP_SUPER_ADMIN_EMAIL"),
    password: requiredEnvironmentValue("BOOTSTRAP_SUPER_ADMIN_PASSWORD"),
    name: requiredEnvironmentValue("BOOTSTRAP_SUPER_ADMIN_NAME"),
    role: "super_admin",
  },
  {
    email: requiredEnvironmentValue("BOOTSTRAP_ADMIN_EMAIL"),
    password: requiredEnvironmentValue("BOOTSTRAP_ADMIN_PASSWORD"),
    name: requiredEnvironmentValue("BOOTSTRAP_ADMIN_NAME"),
    role: "admin",
  },
] as const;
const resetExistingPasswords = process.argv.includes("--reset-password");

for (const account of accounts) {
  if (account.password.length < 8) {
    throw new Error(`The password for ${account.role} must contain at least 8 characters.`);
  }
  if (account.password.length > 128) {
    throw new Error(`The password for ${account.role} must contain at most 128 characters.`);
  }
}

if (accounts[0].email === accounts[1].email) {
  throw new Error("The super admin and admin accounts must use different email addresses.");
}
if (accounts[0].password === accounts[1].password) {
  throw new Error("The super admin and admin accounts must use different passwords.");
}

const prisma = new PrismaClient({
  adapter: createMysqlAdapter(connectionString),
});

try {
  const auth = betterAuth({
    appName: "Dwi Teknik",
    baseURL,
    secret,
    database: prismaAdapter(prisma, { provider: "mysql" }),
    emailAndPassword: { enabled: true, minPasswordLength: 8 },
    plugins: [
      admin({
        roles: {
          admin: userAc,
          user: userAc,
          super_admin: adminAc,
        },
        adminRoles: ["super_admin"],
      }),
    ],
  });
  const authContext = await auth.$context;

  for (const account of accounts) {
    const existing = await prisma.user.findUnique({
      where: { email: account.email },
      select: { id: true },
    });

    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: { role: account.role },
      });
      if (resetExistingPasswords) {
        const password = await authContext.password.hash(account.password);
        const credentialAccount = await prisma.account.findFirst({
          where: { userId: existing.id, providerId: "credential" },
          select: { id: true },
        });
        if (credentialAccount) {
          await prisma.account.update({
            where: { id: credentialAccount.id },
            data: { password },
          });
        } else {
          await prisma.account.create({
            data: {
              id: randomUUID(),
              accountId: existing.id,
              providerId: "credential",
              userId: existing.id,
              password,
            },
          });
        }
        console.info(`Reset password for ${account.role} account ${account.email}.`);
        continue;
      }
      console.info(`Updated role for ${account.role} account ${account.email}.`);
      continue;
    }

    const result = await auth.api.signUpEmail({
      body: {
        email: account.email,
        password: account.password,
        name: account.name,
      },
    });
    await prisma.user.update({
      where: { id: result.user.id },
      data: { role: account.role },
    });
    console.info(`Created ${account.role} account ${account.email}.`);
  }
} finally {
  await prisma.$disconnect();
}
