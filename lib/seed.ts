import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  alerts,
  captureResults,
  changes as changesTable,
  diffRuns,
  incidents,
  memberships,
  orgs,
  orgSettings,
  profiles,
  seedState,
  snapshotReviews,
  snapshots,
  users,
} from "@/db/schema";
import { FIXTURES, DEMO_HISTORY_DAYS } from "@/db/fixtures/ids";
import { hashPassword } from "@/lib/auth/password";
import { type EvidenceBodyV1, hashEvidenceBody, signHash } from "@/lib/evidence";
import { activeSigningKey } from "@/lib/env";
import { assembleState, manifest, overallCompleteness } from "@/lib/engine";
import { computeDiff } from "@/lib/diff";
import { getConnector } from "@/lib/gbp";
import { RESOURCE_TYPES, type SnapshotStateV1 } from "@/lib/gbp/types";

interface ProfileSpec {
  id: string;
  externalLocationId: string;
  incident: "review_attack" | "suspension" | null;
}

const PROFILE_SPECS: ProfileSpec[] = [
  { id: FIXTURES.profileA.id, externalLocationId: FIXTURES.profileA.externalLocationId, incident: "review_attack" },
  { id: FIXTURES.profileB.id, externalLocationId: FIXTURES.profileB.externalLocationId, incident: "suspension" },
  { id: FIXTURES.profileC.id, externalLocationId: FIXTURES.profileC.externalLocationId, incident: null },
];

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setUTCHours(9, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

/**
 * Idempotent demo seed. Creates the demo user/org (stable fixture IDs), three
 * protected profiles, ~40 days of hash-chained history each, and two planted
 * incidents (a deleted 5★ review + a suspension) with real changes/alerts.
 */
export async function seedDemo(): Promise<{ seeded: boolean; profiles: number; snapshots: number }> {
  const { keyId, secret } = activeSigningKey();
  const connector = getConnector();

  // 1) Ensure demo user / org / membership / settings / seed_state exist.
  const passwordHash = await hashPassword(FIXTURES.user.password);
  await db
    .insert(users)
    .values({
      id: FIXTURES.user.id,
      email: FIXTURES.user.email,
      emailNormalized: FIXTURES.user.email.toLowerCase(),
      name: FIXTURES.user.name,
      passwordHash,
    })
    .onConflictDoNothing();

  await db
    .insert(orgs)
    .values({ id: FIXTURES.org.id, name: FIXTURES.org.name, plan: "agency", isDemo: true })
    .onConflictDoNothing();

  await db
    .insert(memberships)
    .values({ id: FIXTURES.membership.id, userId: FIXTURES.user.id, orgId: FIXTURES.org.id, role: "owner" })
    .onConflictDoNothing();

  await db.insert(orgSettings).values({ orgId: FIXTURES.org.id }).onConflictDoNothing();

  await db
    .insert(seedState)
    .values({ dataset: FIXTURES.dataset, activeOrgId: FIXTURES.org.id })
    .onConflictDoUpdate({ target: seedState.dataset, set: { activeOrgId: FIXTURES.org.id, appliedAt: new Date() } });

  // If profiles already exist for the demo org, treat as already-seeded.
  const existing = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.orgId, FIXTURES.org.id));
  if (existing.length > 0) {
    const snapCount = await db.execute(
      sql`select count(*)::int as c from gmbvault.snapshots s join gmbvault.profiles p on p.id = s.profile_id where p.org_id = ${FIXTURES.org.id}`,
    );
    return { seeded: false, profiles: existing.length, snapshots: Number((snapCount as unknown as { c: number }[])[0]?.c ?? 0) };
  }

  let totalSnapshots = 0;

  for (const spec of PROFILE_SPECS) {
    // Base capture at latest sequence to derive stable profile metadata.
    const latestSeq = DEMO_HISTORY_DAYS;
    const baseEnv = await connector.capture({
      profileId: spec.id,
      externalLocationId: spec.externalLocationId,
      sequence: latestSeq,
      capturedAtIso: daysAgoIso(0),
      forceIncident: null,
    });
    const baseState = assembleState(baseEnv);

    await db.insert(profiles).values({
      id: spec.id,
      orgId: FIXTURES.org.id,
      externalLocationId: spec.externalLocationId,
      name: baseState.name,
      address: baseState.address,
      phone: baseState.phone,
      website: baseState.website,
      primaryCategory: baseState.primaryCategory,
      categories: baseState.categories,
      status: "active",
      nextCaptureAt: new Date(Date.now() + 24 * 3600 * 1000),
    });

    // Build the full chain in-memory for speed, then bulk insert.
    const rows: (typeof snapshots.$inferInsert)[] = [];
    const perSnapshotState: SnapshotStateV1[] = [];
    const perSnapshotEnv: Awaited<ReturnType<typeof connector.capture>>[] = [];
    let previousHash: string | null = null;

    for (let seq = 1; seq <= DEMO_HISTORY_DAYS; seq++) {
      const daysAgo = DEMO_HISTORY_DAYS - seq;
      // Plant the incident ONLY on the final snapshot so the previous snapshot is
      // a clean baseline and the baseline→incident diff surfaces the change.
      const isIncidentDay = spec.incident !== null && seq === DEMO_HISTORY_DAYS;
      const capturedAtIso = daysAgoIso(daysAgo);
      const env = await connector.capture({
        profileId: spec.id,
        externalLocationId: spec.externalLocationId,
        sequence: seq,
        capturedAtIso,
        forceIncident: isIncidentDay ? spec.incident : null,
      });
      const state = assembleState(env);
      const { completeness } = overallCompleteness(env);
      const body: EvidenceBodyV1 = {
        evidenceVersion: 1,
        profileId: spec.id,
        externalLocationId: spec.externalLocationId,
        sequence: seq,
        previousHash,
        schemaVersion: 1,
        capturedStartedAt: env.startedAt,
        capturedFinishedAt: env.finishedAt,
        connector: env.connector,
        state,
        resources: manifest(env),
      };
      const contentHash = hashEvidenceBody(body);
      const signature = signHash(contentHash, secret);

      rows.push({
        profileId: spec.id,
        sequence: seq,
        kind: "scheduled",
        capturedStartedAt: new Date(env.startedAt),
        capturedFinishedAt: new Date(env.finishedAt),
        source: env.connector.name,
        connectorVersion: env.connector.version,
        state,
        evidenceBody: body,
        rating: String(state.rating),
        reviewCount: state.reviewCount,
        photoCount: state.photoCount,
        completeness,
        contentHash,
        previousHash,
        signature,
        signatureAlgorithm: "HMAC-SHA256",
        signingKeyId: keyId,
        takenAt: new Date(env.finishedAt),
      });
      perSnapshotState.push(state);
      perSnapshotEnv.push(env);
      previousHash = contentHash;
    }

    const insertedSnaps = await db.insert(snapshots).values(rows).returning({ id: snapshots.id, sequence: snapshots.sequence });
    insertedSnaps.sort((a, b) => a.sequence - b.sequence);
    totalSnapshots += insertedSnaps.length;

    // Bulk capture_results + reviews.
    const crValues = insertedSnaps.flatMap((s, i) => {
      const env = perSnapshotEnv[i];
      return RESOURCE_TYPES.map((rt) => ({
        snapshotId: s.id,
        resourceType: rt,
        completeness: env.resources[rt].completeness,
        itemCount: env.resources[rt].itemCount,
        pageCount: env.resources[rt].pageCount,
        rawDigest: env.resources[rt].digest,
        error: env.resources[rt].error?.message ?? null,
      }));
    });
    await db.insert(captureResults).values(crValues);

    const revValues = insertedSnaps.flatMap((s, i) =>
      perSnapshotState[i].reviews.map((r) => ({
        snapshotId: s.id,
        externalReviewId: r.externalReviewId,
        authorName: r.authorName,
        rating: r.rating,
        text: r.text,
        googleCreatedAt: r.googleCreatedAt ? new Date(r.googleCreatedAt) : null,
      })),
    );
    if (revValues.length > 0) await db.insert(snapshotReviews).values(revValues);

    // Compute the incident transition diff (last two snapshots) and persist.
    if (spec.incident) {
      const n = insertedSnaps.length;
      const fromSnap = insertedSnaps[n - 2];
      const toSnap = insertedSnaps[n - 1];
      const diff = computeDiff({
        prev: { state: perSnapshotState[n - 2] },
        next: { state: perSnapshotState[n - 1], completeness: "complete", incompleteResources: [] },
      });
      await db.insert(diffRuns).values({
        fromSnapshotId: fromSnap.id,
        toSnapshotId: toSnap.id,
        status: diff.status,
      });
      if (diff.status === "computed" && diff.changes.length > 0) {
        const inserted = await db
          .insert(changesTable)
          .values(
            diff.changes.map((c) => ({
              profileId: spec.id,
              fromSnapshotId: fromSnap.id,
              toSnapshotId: toSnap.id,
              entityType: c.entityType,
              externalEntityId: c.externalEntityId,
              type: c.type,
              fieldPath: c.fieldPath,
              before: c.before,
              after: c.after,
              severity: c.severity,
              fingerprint: c.fingerprint,
            })),
          )
          .onConflictDoNothing()
          .returning();

        const criticals = inserted.filter((c) => c.severity === "critical");
        const warnings = inserted.filter((c) => c.severity === "warning");
        let incidentId: string | null = null;
        if (spec.incident === "suspension") {
          await db.update(profiles).set({ status: "suspended" }).where(eq(profiles.id, spec.id));
        }
        const inc = (
          await db
            .insert(incidents)
            .values({
              orgId: FIXTURES.org.id,
              profileId: spec.id,
              type: spec.incident === "suspension" ? "suspension" : "review_attack",
              status: "open",
              title:
                spec.incident === "suspension"
                  ? `${perSnapshotState[n - 1].name} was suspended`
                  : `Review integrity incident on ${perSnapshotState[n - 1].name}`,
              baselineSnapshotId: fromSnap.id,
              incidentSnapshotId: toSnap.id,
              createdBy: FIXTURES.user.id,
            })
            .returning()
        )[0];
        incidentId = inc.id;

        for (const c of [...criticals, ...warnings]) {
          await db
            .insert(alerts)
            .values({
              orgId: FIXTURES.org.id,
              profileId: spec.id,
              changeId: c.id,
              incidentId,
              level: c.severity,
              message: `${perSnapshotState[n - 1].name}: ${c.type.replace(/_/g, " ")}`,
              dedupeKey: `${toSnap.id}:${c.fingerprint}`,
            })
            .onConflictDoNothing();
        }
      }
    }
  }

  return { seeded: true, profiles: PROFILE_SPECS.length, snapshots: totalSnapshots };
}
