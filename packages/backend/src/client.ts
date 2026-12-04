import { createMysqlAdapter } from "./mysql-adapter";
import { PrismaClient } from "./generated/prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  dwiPrisma?: PrismaClient;
};

export function getPrisma() {
  if (globalForPrisma.dwiPrisma) return globalForPrisma.dwiPrisma;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to access the database.");
  }

  const adapter = createMysqlAdapter(connectionString);
  const prisma = new PrismaClient({ adapter });
  globalForPrisma.dwiPrisma = prisma;
  return prisma;
}
