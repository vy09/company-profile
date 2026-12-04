import { PrismaMariaDb } from "@prisma/adapter-mariadb";

export function createMysqlAdapter(connectionString: string) {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("DATABASE_URL must be a valid MySQL connection URL.");
  }

  if (url.protocol !== "mysql:" || url.pathname.length < 2) {
    throw new Error(
      "DATABASE_URL must use mysql:// and include a database name.",
    );
  }

  return new PrismaMariaDb(connectionString);
}
