import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  alerts,
  apiKeys,
  captureResults,
  changes,
  emailOutbox,
  incidents,
  memberships,
  orgs,
  orgSettings,
  packets,
  packetVersions,
  profiles,
  snapshotReviews,
  snapshotRuns,
  snapshots,
  users,
} from "@/db/schema";
import type { SnapshotStateV1 } from "@/lib/gbp/types";

// ---------------------------------------------------------------------------
// Profiles
// ---------------------------------------------------------------------------
export interface ProfileSummary {
  id: string;
  name: string;
  address: string;
  primaryCategory: string;
  status: string;
  externalLocationId: string;
  latestRating: number | null;
  latestReviewCount: number;
  latestPhotoCount: number;
  snapshotCount: number;
  lastSnapshotAt: Date | null;
  openIncidents: number;
}

export async function listProfiles(orgId: string): Promise<ProfileSummary[]> {
  const profs = await db.select().from(profiles).where(eq(profiles.orgId, orgId)).orderBy(profiles.name);
  const summaries: ProfileSummary[] = [];
  for (const p of profs) {
    const latest = (
      await db.select().from(snapshots).where(eq(snapshots.profileId, p.id)).orderBy(desc(snapshots.sequence)).limit(1)
    )[0];
    const [{ c: snapCount }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(snapshots)
      .where(eq(snapshots.profileId, p.id));
    const [{ c: openInc }] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(incidents)
      .where(and(eq(incidents.profileId, p.id), eq(incidents.status, "open")));
    summaries.push({
      id: p.id,
      name: p.name,
      address: p.address,
      primaryCategory: p.primaryCategory,
      status: p.status,
      externalLocationId: p.externalLocationId,
      latestRating: latest?.rating != null ? Number(latest.rating) : null,
      latestReviewCount: latest?.reviewCount ?? 0,
      latestPhotoCount: latest?.photoCount ?? 0,
      snapshotCount: snapCount,
      lastSnapshotAt: latest?.takenAt ?? null,
      openIncidents: openInc,
    });
  }
  return summaries;
}

export async function getProfile(orgId: string, profileId: string) {
  return (
    await db.select().from(profiles).where(and(eq(profiles.id, profileId), eq(profiles.orgId, orgId))).limit(1)
  )[0] ?? null;
}

export interface RatingPoint {
  sequence: number;
  rating: number;
  reviewCount: number;
  takenAt: string;
}

export async function ratingHistory(profileId: string): Promise<RatingPoint[]> {
  const rows = await db
    .select({ sequence: snapshots.sequence, rating: snapshots.rating, reviewCount: snapshots.reviewCount, takenAt: snapshots.takenAt })
    .from(snapshots)
    .where(eq(snapshots.profileId, profileId))
    .orderBy(snapshots.sequence);
  return rows.map((r) => ({
    sequence: r.sequence,
    rating: r.rating != null ? Number(r.rating) : 0,
    reviewCount: r.reviewCount,
    takenAt: (r.takenAt as Date).toISOString(),
  }));
}

export async function listSnapshots(profileId: string, limit = 100) {
  return db
    .select({
      id: snapshots.id,
      sequence: snapshots.sequence,
      kind: snapshots.kind,
      takenAt: snapshots.takenAt,
      rating: snapshots.rating,
      reviewCount: snapshots.reviewCount,
      photoCount: snapshots.photoCount,
      completeness: snapshots.completeness,
      contentHash: snapshots.contentHash,
      previousHash: snapshots.previousHash,
    })
    .from(snapshots)
    .where(eq(snapshots.profileId, profileId))
    .orderBy(desc(snapshots.sequence))
    .limit(limit);
}

export async function getSnapshot(snapshotId: string) {
  const snap = (await db.select().from(snapshots).where(eq(snapshots.id, snapshotId)).limit(1))[0];
  if (!snap) return null;
  const prof = (await db.select().from(profiles).where(eq(profiles.id, snap.profileId)).limit(1))[0];
  const results = await db.select().from(captureResults).where(eq(captureResults.snapshotId, snapshotId));
  const reviews = await db.select().from(snapshotReviews).where(eq(snapshotReviews.snapshotId, snapshotId));
  // Render from the SIGNED evidence body (source of truth), not the mutable
  // `state` column, so the displayed listing always matches what was sealed.
  const signedState = (snap.evidenceBody as { state: SnapshotStateV1 }).state;
  return { snapshot: snap, profile: prof, captureResults: results, reviews, state: signedState };
}

export async function snapshotOrgId(snapshotId: string): Promise<string | null> {
  const rows = await db
    .select({ orgId: profiles.orgId })
    .from(snapshots)
    .innerJoin(profiles, eq(profiles.id, snapshots.profileId))
    .where(eq(snapshots.id, snapshotId))
    .limit(1);
  return rows[0]?.orgId ?? null;
}

// ---------------------------------------------------------------------------
// Changes / incidents / alerts
// ---------------------------------------------------------------------------
export async function profileChanges(profileId: string, limit = 100) {
  return db.select().from(changes).where(eq(changes.profileId, profileId)).orderBy(desc(changes.detectedAt)).limit(limit);
}

export async function transitionChanges(toSnapshotId: string) {
  return db.select().from(changes).where(eq(changes.toSnapshotId, toSnapshotId)).orderBy(desc(changes.severity));
}

export async function listIncidents(orgId: string) {
  const rows = await db
    .select({
      incident: incidents,
      profileName: profiles.name,
    })
    .from(incidents)
    .innerJoin(profiles, eq(profiles.id, incidents.profileId))
    .where(eq(incidents.orgId, orgId))
    .orderBy(desc(incidents.detectedAt));
  return rows;
}

export async function getIncident(orgId: string, incidentId: string) {
  const inc = (
    await db.select().from(incidents).where(and(eq(incidents.id, incidentId), eq(incidents.orgId, orgId))).limit(1)
  )[0];
  if (!inc) return null;
  const prof = (await db.select().from(profiles).where(eq(profiles.id, inc.profileId)).limit(1))[0];
  const incChanges = inc.incidentSnapshotId ? await transitionChanges(inc.incidentSnapshotId) : [];
  const baseline = inc.baselineSnapshotId
    ? (await db.select().from(snapshots).where(eq(snapshots.id, inc.baselineSnapshotId)).limit(1))[0]
    : null;
  const incidentSnap = inc.incidentSnapshotId
    ? (await db.select().from(snapshots).where(eq(snapshots.id, inc.incidentSnapshotId)).limit(1))[0]
    : null;
  return { incident: inc, profile: prof, changes: incChanges, baseline, incidentSnap };
}

export async function listAlerts(orgId: string, limit = 100) {
  const rows = await db
    .select({ alert: alerts, profileName: profiles.name })
    .from(alerts)
    .innerJoin(profiles, eq(profiles.id, alerts.profileId))
    .where(eq(alerts.orgId, orgId))
    .orderBy(desc(alerts.createdAt))
    .limit(limit);
  return rows;
}

export async function unreadAlertCount(orgId: string): Promise<number> {
  const [{ c }] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(alerts)
    .where(and(eq(alerts.orgId, orgId), sql`${alerts.readAt} is null`));
  return c;
}

// ---------------------------------------------------------------------------
// Runs
// ---------------------------------------------------------------------------
export async function listRuns(orgId: string, limit = 60) {
  return db
    .select({ run: snapshotRuns, profileName: profiles.name })
    .from(snapshotRuns)
    .innerJoin(profiles, eq(profiles.id, snapshotRuns.profileId))
    .where(eq(snapshotRuns.orgId, orgId))
    .orderBy(desc(snapshotRuns.startedAt))
    .limit(limit);
}

// ---------------------------------------------------------------------------
// Packets
// ---------------------------------------------------------------------------
export async function listPackets(orgId: string) {
  const rows = await db
    .select({ packet: packets, profileName: profiles.name })
    .from(packets)
    .innerJoin(profiles, eq(profiles.id, packets.profileId))
    .where(eq(packets.orgId, orgId))
    .orderBy(desc(packets.createdAt));
  return rows;
}

export async function getPacket(orgId: string, packetId: string) {
  const packet = (
    await db.select().from(packets).where(and(eq(packets.id, packetId), eq(packets.orgId, orgId))).limit(1)
  )[0];
  if (!packet) return null;
  const prof = (await db.select().from(profiles).where(eq(profiles.id, packet.profileId)).limit(1))[0];
  const versions = await db
    .select()
    .from(packetVersions)
    .where(eq(packetVersions.packetId, packetId))
    .orderBy(desc(packetVersions.version));
  return { packet, profile: prof, versions };
}

// ---------------------------------------------------------------------------
// Org / team / settings / api keys / outbox
// ---------------------------------------------------------------------------
export async function getOrg(orgId: string) {
  return (await db.select().from(orgs).where(eq(orgs.id, orgId)).limit(1))[0] ?? null;
}

export async function getOrgSettings(orgId: string) {
  return (await db.select().from(orgSettings).where(eq(orgSettings.orgId, orgId)).limit(1))[0] ?? null;
}

export async function listMembers(orgId: string) {
  return db
    .select({ membership: memberships, user: users })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.orgId, orgId))
    .orderBy(memberships.createdAt);
}

export async function listApiKeys(orgId: string) {
  return db.select().from(apiKeys).where(eq(apiKeys.orgId, orgId)).orderBy(desc(apiKeys.createdAt));
}

export async function listOutbox(orgId: string, limit = 50) {
  return db.select().from(emailOutbox).where(eq(emailOutbox.orgId, orgId)).orderBy(desc(emailOutbox.createdAt)).limit(limit);
}

export interface DashboardStats {
  profiles: number;
  snapshots: number;
  openIncidents: number;
  unreadAlerts: number;
  protectedReviews: number;
}

export async function dashboardStats(orgId: string): Promise<DashboardStats> {
  const profIds = (await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.orgId, orgId))).map((p) => p.id);
  if (profIds.length === 0) {
    return { profiles: 0, snapshots: 0, openIncidents: 0, unreadAlerts: 0, protectedReviews: 0 };
  }
  const [{ c: snaps }] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(snapshots)
    .where(inArray(snapshots.profileId, profIds));
  const [{ c: openInc }] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(incidents)
    .where(and(eq(incidents.orgId, orgId), eq(incidents.status, "open")));
  const unread = await unreadAlertCount(orgId);
  let protectedReviews = 0;
  for (const pid of profIds) {
    const latest = (
      await db
        .select({ reviewCount: snapshots.reviewCount })
        .from(snapshots)
        .where(eq(snapshots.profileId, pid))
        .orderBy(desc(snapshots.sequence))
        .limit(1)
    )[0];
    protectedReviews += latest?.reviewCount ?? 0;
  }
  return { profiles: profIds.length, snapshots: snaps, openIncidents: openInc, unreadAlerts: unread, protectedReviews };
}
