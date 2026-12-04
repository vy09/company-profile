import "./prisma/load-env";
import { defineConfig, env } from "prisma/config";

const databaseUrl = env("DATABASE_URL");
const mainDatabase = new URL(databaseUrl);
const databaseName = mainDatabase.pathname.replace(/^\/+|\/+$/g, "");
const applicationDatabasePath = mainDatabase.pathname;

if (mainDatabase.protocol !== "mysql:" || !databaseName) {
  throw new Error(
    "DATABASE_URL must be a MySQL URL that includes a database name.",
  );
}

const webDatabaseUrl =
  process.env.WEB_DATABASE_URL ||
  (() => {
    mainDatabase.pathname = `/${databaseName}_web`;
    return mainDatabase.toString();
  })();
const webDatabase = new URL(webDatabaseUrl);

if (
  mainDatabase.hostname === webDatabase.hostname &&
  mainDatabase.port === webDatabase.port &&
  applicationDatabasePath === webDatabase.pathname
) {
  throw new Error(
    "WEB_DATABASE_URL must point to a different database than DATABASE_URL.",
  );
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: databaseUrl,
    shadowDatabaseUrl: webDatabaseUrl,
  },
});
