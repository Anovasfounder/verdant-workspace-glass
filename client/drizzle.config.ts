import { defineConfig } from "drizzle-kit";
import { existsSync } from "node:fs";

if (!process.env.DATABASE_URL_MIGRATE && existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

// Migrations run as the database owner (DATABASE_URL_MIGRATE, direct host).
// The app itself connects as app_user through DATABASE_URL, which cannot bypass RLS.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env["DATABASE_URL_MIGRATE"] ?? "" },
  strict: true,
  verbose: true,
});
