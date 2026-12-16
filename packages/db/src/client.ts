import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";

const { Pool } = pg;

export function getDatabaseUrl(): string {
  return (
    process.env.DATABASE_URL ??
    "postgresql://dispatchr:dispatchr@localhost:5432/dispatchr"
  );
}

export function createDb(connectionString = getDatabaseUrl()) {
  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });
  return { db, pool };
}

export type Database = ReturnType<typeof createDb>["db"];
