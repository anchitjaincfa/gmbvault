import crypto from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { seedDemo } from "@/lib/seed";
import { FIXTURES } from "@/db/fixtures/ids";

/**
 * Reset the demo dataset: audited purge of the demo org's operational data via
 * the SECURITY DEFINER function, then a fresh idempotent reseed — in one tx.
 */
export async function resetDemo(actorUserId: string | null): Promise<{ ok: true; profiles: number; snapshots: number }> {
  const requestId = `reset_${crypto.randomBytes(8).toString("hex")}`;
  await db.execute(
    sql`select gmbvault_private.purge_demo_data(${requestId}, ${actorUserId ?? FIXTURES.user.id}::uuid)`,
  );
  const res = await seedDemo();
  return { ok: true, profiles: res.profiles, snapshots: res.snapshots };
}
