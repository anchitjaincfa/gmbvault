import { sql } from "drizzle-orm";
import { db } from "@/db";
import { activeSigningKey } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const checks: Record<string, boolean> = { db: false, signingKey: false };
  try {
    await db.execute(sql`select 1`);
    checks.db = true;
  } catch {
    checks.db = false;
  }
  try {
    activeSigningKey();
    checks.signingKey = true;
  } catch {
    checks.signingKey = false;
  }
  const ok = checks.db && checks.signingKey;
  return Response.json(
    { ok, checks, service: "gmbvault", time: new Date().toISOString() },
    { status: ok ? 200 : 503 },
  );
}
