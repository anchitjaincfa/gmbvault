import { db } from "@/db";
import { profiles, cronDispatchRuns } from "@/db/schema";
import { eq } from "drizzle-orm";
import { takeSnapshot } from "@/lib/engine";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// GET /api/cron/snapshot — scheduled dispatcher. Vercel Cron (or any external
// scheduler) hits this on a daily cadence and it snapshots every profile.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const authHeader = request.headers.get("authorization");
  const secret = env().CRON_SECRET;
  const authorized = authHeader === `Bearer ${secret}` || url.searchParams.get("secret") === secret;
  if (!authorized) {
    return new Response("unauthorized", { status: 401 });
  }

  const allProfiles = await db.select().from(profiles);

  const run = (
    await db
      .insert(cronDispatchRuns)
      .values({ status: "running", profilesConsidered: allProfiles.length })
      .returning()
  )[0];

  let profilesRun = 0;
  let hadError = false;

  for (const p of allProfiles) {
    try {
      await takeSnapshot({ profileId: p.id, kind: "scheduled", trigger: "cron" });
      profilesRun += 1;
    } catch (err) {
      hadError = true;
      console.error(`cron snapshot failed for profile ${p.id}:`, err);
    }
  }

  await db
    .update(cronDispatchRuns)
    .set({
      finishedAt: new Date(),
      status: hadError ? "error" : "ok",
      profilesConsidered: allProfiles.length,
      profilesRun,
    })
    .where(eq(cronDispatchRuns.id, run.id));

  return Response.json({ ok: true, profilesRun, profilesConsidered: allProfiles.length });
}
