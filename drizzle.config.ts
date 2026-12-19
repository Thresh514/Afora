import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: [".env.local", ".env"] });

const url =
  process.env.AFORA_DRIZZLE_DATABASE_URL ||
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.DATABASE_URL;

export default defineConfig({
  dialect: "postgresql",
  schema: "./database/postgres/drizzle-schema.ts",
  out: process.env.AFORA_DRIZZLE_OUT || "./database/postgres/migrations",
  schemaFilter: ["afora", "migration"],
  ...(url ? { dbCredentials: { url } } : {}),
  introspect: { casing: "camel" },
  strict: true,
});
