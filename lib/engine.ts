import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  alerts,
  captureResults,
  changes as changesTable,
  diffRuns,
  incidents,
  profiles,
  snapshots,
  snapshotReviews,
  snapshotRuns,
} from "@/db/schema";
import {
  type EvidenceBodyV1,
  type ResourceManifestEntry,
  sealEvidence,
} from "@/lib/evidence";
import { computeDiff } from "@/lib/diff";
import { getConnector } from "@/lib/gbp";
import {
  type CaptureEnvelopeV1,
  type Completeness,
  type Photo,
  type Post,
  type Qna,
  type Review,
  type ResourceType,
  type SnapshotStateV1,
  RESOURCE_TYPES,
} from "@/lib/gbp/types";

// Reassemble the normalized state from the capture envelope's resource results.
export function assembleState(env: CaptureEnvelopeV1): SnapshotStateV1 {
  const core = (env.resources.profile.data ?? {}) as Partial<SnapshotStateV1>;
  const reviews = ((env.resources.reviews.data as Review[]) ?? []).slice();
  const photos = ((env.resources.photos.data as Photo[]) ?? []).slice();
  const posts = ((env.resources.posts.data as Post[]) ?? []).slice();
  const qna = ((env.resources.qna.data as Qna[]) ?? []).slice();
  const rating =
    reviews.length > 0
      ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
      : 0;
  return {
    name: core.name ?? "",
    address: core.address ?? "",
    phone: core.phone ?? null,
    website: core.website ?? null,
    primaryCategory: core.primaryCategory ?? "",
    categories: core.categories ?? [],
    hours: core.hours ?? {},
    status: core.status ?? "active",
    rating,
    reviewCount: reviews.length,
    photoCount: photos.length,
    reviews,
    photos,
    posts,
    qna,
  };
}

export function overallCompleteness(env: CaptureEnvelopeV1): {
  completeness: Completeness;
  incompleteResources: ResourceType[];
} {
  const incomplete: ResourceType[] = [];
  for (const rt of RESOURCE_TYPES) {
    if (env.resources[rt].completeness !== "complete") incomplete.push(rt);
  }
  const completeness: Completeness =
    incomplete.length === 0 ? "complete" : incomplete.length === RESOURCE_TYPES.length ? "failed" : "partial";
  return { completeness, incompleteResources: incomplete };
}

export function manifest(env: CaptureEnvelopeV1): ResourceManifestEntry[] {
  return RESOURCE_TYPES.map((rt) => {
    const r = env.resources[rt];
    return {
      resourceType: rt,
      completeness: r.completeness,
      itemCount: r.itemCount,
      pageCount: r.pageCount,
      digest: r.digest,
      error: r.error?.message ?? null,
    };
  });
}

const SEVERITY_TO_LEVEL: Record<string, string> = { info: "info", warning: "warning", critical: "critical" };

export interface TakeSnapshotInput {
  profileId: string;
  kind?: "scheduled" | "manual" | "pre-change";
  trigger?: "manual" | "cron" | "simulate";
  requestedBy?: string | null;
  capturedAtIso?: string;
  forceIncident?: "review_attack" | "suspension" | null;
  simulatePartial?: boolean;
  explicitSequence?: number; // used by the seed to build history in order
}

export interface TakeSnapshotResult {
  snapshotId: string;
  sequence: number;
  suppressed: boolean;
  changeCount: number;
  criticalCount: number;
  incidentId: string | null;
}

/**
 * Capture → seal → append snapshot → diff → raise changes/alerts/incidents,
 * all in one transaction under a per-profile advisory lock.
 */
export async function takeSnapshot(input: TakeSnapshotInput): Promise<TakeSnapshotResult> {
  const connector = getConnector();
  const idempotencyKey = `${input.profileId}:${input.explicitSequence ?? "auto"}:${input.trigger ?? "manual"}:${input.capturedAtIso ?? Date.now()}`;

  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${input.profileId}))`);

    const prof = (await tx.select().from(profiles).where(eq(profiles.id, input.profileId)).limit(1))[0];
    if (!prof) throw new Error("profile not found");

    const prevRows = await tx
      .select()
      .from(snapshots)
      .where(eq(snapshots.profileId, input.profileId))
      .orderBy(desc(snapshots.sequence))
      .limit(1);
    const prev = prevRows[0] ?? null;
    const sequence = input.explicitSequence ?? (prev ? prev.sequence + 1 : 1);
    const previousHash = prev ? prev.contentHash : null;
    const capturedAtIso = input.capturedAtIso ?? new Date().toISOString();

    const run = (
      await tx
        .insert(snapshotRuns)
        .values({
          profileId: prof.id,
          orgId: prof.orgId,
          idempotencyKey,
          trigger: input.trigger ?? "manual",
          requestedBy: input.requestedBy ?? null,
          status: "running",
        })
        .returning()
    )[0];

    const env = await connector.capture({
      profileId: prof.id,
      externalLocationId: prof.externalLocationId,
      sequence,
      capturedAtIso,
      forceIncident: input.forceIncident ?? null,
      simulatePartial: input.simulatePartial ?? false,
    });

    const state = assembleState(env);
    const { completeness, incompleteResources } = overallCompleteness(env);

    const body: EvidenceBodyV1 = {
      evidenceVersion: 1,
      profileId: prof.id,
      externalLocationId: prof.externalLocationId,
      sequence,
      previousHash,
      schemaVersion: 1,
      capturedStartedAt: env.startedAt,
      capturedFinishedAt: env.finishedAt,
      connector: env.connector,
      state,
      resources: manifest(env),
    };
    const sealed = sealEvidence(body);

    const snap = (
      await tx
        .insert(snapshots)
        .values({
          profileId: prof.id,
          sequence,
          kind: input.kind ?? "scheduled",
          runId: run.id,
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
          contentHash: sealed.contentHash,
          previousHash,
          signature: sealed.signature,
          signatureAlgorithm: sealed.signatureAlgorithm,
          signingKeyId: sealed.signingKeyId,
          takenAt: new Date(env.finishedAt),
        })
        .returning()
    )[0];

    // Capture manifest rows
    await tx.insert(captureResults).values(
      RESOURCE_TYPES.map((rt) => ({
        snapshotId: snap.id,
        resourceType: rt,
        completeness: env.resources[rt].completeness,
        itemCount: env.resources[rt].itemCount,
        pageCount: env.resources[rt].pageCount,
        rawDigest: env.resources[rt].digest,
        error: env.resources[rt].error?.message ?? null,
      })),
    );

    // Review projection
    if (state.reviews.length > 0) {
      await tx.insert(snapshotReviews).values(
        state.reviews.map((r) => ({
          snapshotId: snap.id,
          externalReviewId: r.externalReviewId,
          authorName: r.authorName,
          rating: r.rating,
          text: r.text,
          googleCreatedAt: r.googleCreatedAt ? new Date(r.googleCreatedAt) : null,
        })),
      );
    }

    // Diff vs previous. Only use a COMPLETE previous snapshot as a baseline —
    // never diff against a partial capture (would create false deletions).
    const baseline = prev && prev.completeness === "complete" ? { state: prev.state as SnapshotStateV1 } : null;
    const diff = computeDiff({
      prev: baseline,
      next: { state, completeness, incompleteResources },
    });

    await tx.insert(diffRuns).values({
      fromSnapshotId: prev?.id ?? null,
      toSnapshotId: snap.id,
      status: diff.status,
      suppressionReason: diff.status === "suppressed" ? diff.reason : null,
      incompleteResources: diff.status === "suppressed" ? diff.incompleteResources : [],
    });

    let changeCount = 0;
    let criticalCount = 0;
    let incidentId: string | null = null;

    if (diff.status === "computed" && diff.changes.length > 0) {
      const inserted = await tx
        .insert(changesTable)
        .values(
          diff.changes.map((c) => ({
            profileId: prof.id,
            fromSnapshotId: prev?.id ?? null,
            toSnapshotId: snap.id,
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

      changeCount = inserted.length;
      const criticals = inserted.filter((c) => c.severity === "critical");
      const warnings = inserted.filter((c) => c.severity === "warning");
      criticalCount = criticals.length;

      // Open an incident when something critical happens.
      if (criticals.length > 0) {
        const suspension = criticals.find((c) => c.type === "profile_suspended");
        const type = suspension
          ? "suspension"
          : criticals.some((c) => c.type === "review_attack_suspected" || c.type === "review_deleted")
            ? "review_attack"
            : "data_change";
        const title = suspension
          ? `${prof.name} was suspended`
          : type === "review_attack"
            ? `Review integrity incident on ${prof.name}`
            : `Critical change on ${prof.name}`;
        const inc = (
          await tx
            .insert(incidents)
            .values({
              orgId: prof.orgId,
              profileId: prof.id,
              type,
              status: "open",
              title,
              baselineSnapshotId: prev?.id ?? null,
              incidentSnapshotId: snap.id,
              createdBy: input.requestedBy ?? null,
            })
            .returning()
        )[0];
        incidentId = inc.id;
      }

      // Alerts for critical + warning changes (deduped).
      for (const c of [...criticals, ...warnings]) {
        await tx
          .insert(alerts)
          .values({
            orgId: prof.orgId,
            profileId: prof.id,
            changeId: c.id,
            incidentId,
            level: SEVERITY_TO_LEVEL[c.severity] ?? "info",
            message: `${prof.name}: ${c.type.replace(/_/g, " ")}`,
            dedupeKey: `${snap.id}:${c.fingerprint}`,
          })
          .onConflictDoNothing();
      }
    }

    await tx
      .update(snapshotRuns)
      .set({
        status: diff.status === "suppressed" ? "partial" : "ok",
        finishedAt: new Date(),
        itemsBackedUp: state.reviews.length + state.photos.length + state.posts.length + state.qna.length + 1,
      })
      .where(eq(snapshotRuns.id, run.id));

    return {
      snapshotId: snap.id,
      sequence,
      suppressed: diff.status === "suppressed",
      changeCount,
      criticalCount,
      incidentId,
    };
  });
}

export async function currentOrgIdForProfile(profileId: string): Promise<string | null> {
  const rows = await db.select({ orgId: profiles.orgId }).from(profiles).where(eq(profiles.id, profileId)).limit(1);
  return rows[0]?.orgId ?? null;
}
