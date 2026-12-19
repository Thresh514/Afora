import "server-only";
import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as tables from "../../database/postgres/drizzle-schema.ts";
import * as relations from "../../database/postgres/drizzle-relations.ts";

let pool: Pool | undefined;
const schema = { ...tables, ...relations };
let db: NodePgDatabase<typeof schema> | undefined;

/** Reuse a pooled Postgres connection across requests on the Node.js runtime. */
export function getNeonPool(): Pool {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required");

  pool = new Pool({ connectionString });
  attachDatabasePool(pool);
  return pool;
}

/** Use the typed Drizzle schema for application queries. */
export function getNeonDb(): NodePgDatabase<typeof schema> {
  if (!db) db = drizzle(getNeonPool(), { schema });
  return db;
}
