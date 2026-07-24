import "server-only";
import { asc, eq } from "drizzle-orm";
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

/** Verify a single snapshot receipt (hash + signature + link to its predecessor). */
export async function verifySnapshotReceipt(snapshotId: string) {
  const snap = (await db.select().from(snapshots).where(eq(snapshots.id, snapshotId)).limit(1))[0];
  if (!snap) return null;
  const prev = snap.previousHash;
  const record = toRecord(snap);
  const verdict = verifyOne(record, prev);
  return { snapshot: snap, verdict };
}
