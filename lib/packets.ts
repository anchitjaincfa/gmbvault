import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  changes,
  incidents,
  packetChanges,
  packets,
  packetSnapshots,
  packetVersions,
  profiles,
  shareLinks,
  snapshots,
} from "@/db/schema";
import { digestOf, hashToken, newToken } from "@/lib/evidence";

/**
 * Build a draft appeal packet from an incident: title, cover letter, the
 * baseline + incident snapshots and the incident's changes.
 */
export async function createPacketFromIncident(orgId: string, incidentId: string, createdBy: string) {
  const inc = (
    await db.select().from(incidents).where(and(eq(incidents.id, incidentId), eq(incidents.orgId, orgId))).limit(1)
  )[0];
  if (!inc) throw new Error("incident not found");
  const prof = (await db.select().from(profiles).where(eq(profiles.id, inc.profileId)).limit(1))[0];

  const packet = (
    await db
      .insert(packets)
      .values({
        orgId,
        profileId: inc.profileId,
        incidentId: inc.id,
        title: `Appeal packet — ${inc.title}`,
        coverLetter: defaultCoverLetter(prof?.name ?? "the business", inc.type),
        status: "draft",
        createdBy,
      })
      .returning()
  )[0];

  const snapIds = [inc.baselineSnapshotId, inc.incidentSnapshotId].filter(Boolean) as string[];
  if (snapIds.length) {
    await db
      .insert(packetSnapshots)
      .values(snapIds.map((sid, i) => ({ packetId: packet.id, snapshotId: sid, position: i })))
      .onConflictDoNothing();
  }
  if (inc.incidentSnapshotId) {
    const incChanges = await db.select().from(changes).where(eq(changes.toSnapshotId, inc.incidentSnapshotId));
    if (incChanges.length) {
      await db
        .insert(packetChanges)
        .values(incChanges.map((c, i) => ({ packetId: packet.id, changeId: c.id, position: i })))
        .onConflictDoNothing();
    }
  }
  return packet;
}

export async function createBlankPacket(orgId: string, profileId: string, createdBy: string, title: string) {
  return (
    await db
      .insert(packets)
      .values({ orgId, profileId, title, coverLetter: "", status: "draft", createdBy })
      .returning()
  )[0];
}

export async function updatePacket(orgId: string, packetId: string, fields: { title?: string; coverLetter?: string }) {
  await db
    .update(packets)
    .set({ ...fields, updatedAt: new Date() })
    .where(and(eq(packets.id, packetId), eq(packets.orgId, orgId)));
}

export interface PacketManifest {
  packetId: string;
  title: string;
  profile: { id: string; name: string; externalLocationId: string };
  snapshots: { id: string; sequence: number; contentHash: string; takenAt: string }[];
  changes: { id: string; type: string; severity: string; fingerprint: string }[];
  sealedAt: string;
}

/**
 * Seal the current draft into an immutable packet_version, then mint a public
 * share link that points at the sealed version (never the mutable draft).
 */
export async function sealAndShare(orgId: string, packetId: string, createdBy: string) {
  const packet = (
    await db.select().from(packets).where(and(eq(packets.id, packetId), eq(packets.orgId, orgId))).limit(1)
  )[0];
  if (!packet) throw new Error("packet not found");
  const prof = (await db.select().from(profiles).where(eq(profiles.id, packet.profileId)).limit(1))[0];

  const psRows = await db
    .select({ snap: snapshots })
    .from(packetSnapshots)
    .innerJoin(snapshots, eq(snapshots.id, packetSnapshots.snapshotId))
    .where(eq(packetSnapshots.packetId, packetId))
    .orderBy(packetSnapshots.position);
  const pcRows = await db
    .select({ change: changes })
    .from(packetChanges)
    .innerJoin(changes, eq(changes.id, packetChanges.changeId))
    .where(eq(packetChanges.packetId, packetId))
    .orderBy(packetChanges.position);

  const manifest: PacketManifest = {
    packetId,
    title: packet.title,
    profile: { id: prof.id, name: prof.name, externalLocationId: prof.externalLocationId },
    snapshots: psRows.map((r) => ({
      id: r.snap.id,
      sequence: r.snap.sequence,
      contentHash: r.snap.contentHash,
      takenAt: (r.snap.takenAt as Date).toISOString(),
    })),
    changes: pcRows.map((r) => ({ id: r.change.id, type: r.change.type, severity: r.change.severity, fingerprint: r.change.fingerprint })),
    sealedAt: new Date().toISOString(),
  };
  const contentHash = digestOf(manifest);

  const lastVersion = (
    await db.select().from(packetVersions).where(eq(packetVersions.packetId, packetId)).orderBy(desc(packetVersions.version)).limit(1)
  )[0];
  const version = (lastVersion?.version ?? 0) + 1;

  const pv = (
    await db
      .insert(packetVersions)
      .values({ packetId, version, manifest, contentHash, coverLetter: packet.coverLetter, renderTemplateVersion: "v1" })
      .returning()
  )[0];

  await db.update(packets).set({ status: "sealed", updatedAt: new Date() }).where(eq(packets.id, packetId));

  const { token, hash } = newToken(24);
  await db.insert(shareLinks).values({ packetVersionId: pv.id, tokenHash: hash, createdBy });

  return { packetVersion: pv, token };
}

export async function resolveShareToken(token: string) {
  const hash = hashToken(token);
  const link = (await db.select().from(shareLinks).where(eq(shareLinks.tokenHash, hash)).limit(1))[0];
  if (!link || link.revokedAt) return null;
  if (link.expiresAt && new Date(link.expiresAt) < new Date()) return null;
  const pv = (await db.select().from(packetVersions).where(eq(packetVersions.id, link.packetVersionId)).limit(1))[0];
  if (!pv) return null;
  // best-effort view tracking
  await db.update(shareLinks).set({ lastViewedAt: new Date() }).where(eq(shareLinks.id, link.id)).catch(() => {});
  return { link, packetVersion: pv, manifest: pv.manifest as PacketManifest };
}

export async function revokeShareLink(orgId: string, shareLinkId: string) {
  // scope: ensure link belongs to a packet in this org
  const row = (
    await db
      .select({ id: shareLinks.id })
      .from(shareLinks)
      .innerJoin(packetVersions, eq(packetVersions.id, shareLinks.packetVersionId))
      .innerJoin(packets, eq(packets.id, packetVersions.packetId))
      .where(and(eq(shareLinks.id, shareLinkId), eq(packets.orgId, orgId)))
      .limit(1)
  )[0];
  if (!row) throw new Error("share link not found");
  await db.update(shareLinks).set({ revokedAt: new Date() }).where(eq(shareLinks.id, shareLinkId));
}

export async function listShareLinksForPacket(packetId: string) {
  return db
    .select({ link: shareLinks, version: packetVersions.version, packetVersionId: packetVersions.id })
    .from(shareLinks)
    .innerJoin(packetVersions, eq(packetVersions.id, shareLinks.packetVersionId))
    .where(eq(packetVersions.packetId, packetId))
    .orderBy(desc(shareLinks.createdAt));
}

function defaultCoverLetter(name: string, incidentType: string): string {
  const situation =
    incidentType === "suspension"
      ? `the Google Business Profile for ${name} was suspended`
      : `the Google Business Profile for ${name} was subject to a review-integrity incident`;
  return `To the Google Business Profile Support Team,

I am writing to appeal a recent action taken against my listing. On the date noted in the attached evidence, ${situation}.

The attached GMBVault evidence packet contains dated, cryptographically sealed snapshots of the profile taken before and at the time of the incident. Each snapshot is hash-chained to the previous one and independently verifiable via the included evidence receipt, establishing the exact state of the listing over time.

I respectfully request that you review this evidence and reinstate the listing / restore the affected content.

Thank you for your time and consideration.`;
}
