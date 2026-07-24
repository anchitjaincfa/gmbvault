import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

// Supabase Supavisor transaction pooling does NOT support prepared statements.
// prepare:false + a small pool is required for serverless correctness.
const globalForDb = globalThis as unknown as { _sql?: ReturnType<typeof postgres> };

function client() {
  if (!globalForDb._sql) {
    globalForDb._sql = postgres(env().DATABASE_URL, {
      prepare: false,
      max: 1,
      idle_timeout: 20,
      connect_timeout: 15,
    });
  }
  return globalForDb._sql;
}

export const sql = client();
export const db = drizzle(sql, { schema });
export { schema };
