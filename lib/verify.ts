import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { snapshots } from "@/db/schema";
import { type EvidenceBodyV1, type VerifyRecord, verifyChain, verifyOne } from "@/lib/evidence";

function toRecord(s: typeof snapshots.$inferSelect): VerifyRecord {
  return {
    sequence: s.sequence,
    contentHash: s.contentHash,
    previousHash: s.previousHash,
    signature: s.signature,
    signingKeyId: s.signingKeyId,
    evidenceBody: s.evidenceBody as EvidenceBodyV1,
  };
}

/** Verify the full hash chain for a profile. */
export async function verifyProfileChain(profileId: string) {
  const rows = await db.select().from(snapshots).where(eq(snapshots.profileId, profileId)).orderBy(asc(snapshots.sequence));
  const result = verifyChain(rows.map(toRecord));
  return { result, snapshots: rows };
}

/** Verify a single snapshot receipt (hash + signature + link to its real predecessor). */
export async function verifySnapshotReceipt(snapshotId: string) {
  const snap = (await db.select().from(snapshots).where(eq(snapshots.id, snapshotId)).limit(1))[0];
  if (!snap) return null;
  // Anchor the chain check to the ACTUAL predecessor's content hash (not the
  // row's self-reported previousHash), so a forged link can't self-certify.
  let expectedPrev: string | null = null;
  if (snap.sequence > 1) {
    const predecessor = (
      await db
        .select({ contentHash: snapshots.contentHash })
        .from(snapshots)
        .where(and(eq(snapshots.profileId, snap.profileId), eq(snapshots.sequence, snap.sequence - 1)))
        .limit(1)
    )[0];
    expectedPrev = predecessor?.contentHash ?? null;
  }
  const verdict = verifyOne(toRecord(snap), expectedPrev);
  return { snapshot: snap, verdict };
}
