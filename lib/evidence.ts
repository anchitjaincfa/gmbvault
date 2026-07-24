import crypto from "node:crypto";
import { activeSigningKey, signingKeys } from "@/lib/env";

// ---------------------------------------------------------------------------
// Canonical JSON: deterministic byte representation so a hash is reproducible.
// Object keys are sorted recursively; arrays keep order; primitives untouched.
// ---------------------------------------------------------------------------
export function canonicalize(value: unknown): string {
  return JSON.stringify(sortDeep(value));
}

function sortDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) out[key] = sortDeep(obj[key]);
    return out;
  }
  return value;
}

export function sha256(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

export function digestOf(value: unknown): string {
  return sha256(canonicalize(value));
}

// ---------------------------------------------------------------------------
// The signed evidence body. Hashing THIS covers state + manifest + lineage.
// ---------------------------------------------------------------------------
export interface ResourceManifestEntry {
  resourceType: string;
  completeness: "complete" | "partial" | "failed";
  itemCount: number;
  pageCount: number;
  digest: string;
  error?: string | null;
}

export interface EvidenceBodyV1 {
  evidenceVersion: 1;
  profileId: string;
  externalLocationId: string;
  sequence: number;
  previousHash: string | null;
  schemaVersion: number;
  capturedStartedAt: string;
  capturedFinishedAt: string;
  connector: { name: string; version: string };
  state: unknown;
  resources: ResourceManifestEntry[];
}

const SIGNATURE_DOMAIN = "gmbvault:snapshot:v1:";

export function hashEvidenceBody(body: EvidenceBodyV1): string {
  return sha256(canonicalize(body));
}

export function signHash(contentHash: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(SIGNATURE_DOMAIN + contentHash, "utf8")
    .digest("hex");
}

export interface SealedEvidence {
  contentHash: string;
  signature: string;
  signatureAlgorithm: "HMAC-SHA256";
  signingKeyId: string;
}

export function sealEvidence(body: EvidenceBodyV1): SealedEvidence {
  const { keyId, secret } = activeSigningKey();
  const contentHash = hashEvidenceBody(body);
  return {
    contentHash,
    signature: signHash(contentHash, secret),
    signatureAlgorithm: "HMAC-SHA256",
    signingKeyId: keyId,
  };
}

// ---------------------------------------------------------------------------
// Verification: recompute hash from the stored body, re-check the signature
// using the correct key from the ring, and (in chain mode) confirm linkage.
// ---------------------------------------------------------------------------
export interface VerifyRecord {
  sequence: number;
  contentHash: string;
  previousHash: string | null;
  signature: string;
  signingKeyId: string;
  evidenceBody: EvidenceBodyV1;
}

export interface VerifyResult {
  sequence: number;
  hashValid: boolean;
  signatureValid: boolean;
  chainValid: boolean;
  ok: boolean;
}

export function verifyOne(
  record: VerifyRecord,
  expectedPreviousHash: string | null,
): VerifyResult {
  const recomputed = hashEvidenceBody(record.evidenceBody);
  // Bind the row's sequence to the signed body so a valid body can't be
  // grafted onto a different row.
  const hashValid = recomputed === record.contentHash && record.sequence === record.evidenceBody.sequence;

  const keys = signingKeys();
  const secret = keys[record.signingKeyId];
  const signatureValid = !!secret && timingSafeEqual(signHash(record.contentHash, secret), record.signature);

  const chainValid =
    (record.previousHash ?? null) === (expectedPreviousHash ?? null) &&
    (record.evidenceBody.previousHash ?? null) === (expectedPreviousHash ?? null);

  return {
    sequence: record.sequence,
    hashValid,
    signatureValid,
    chainValid,
    ok: hashValid && signatureValid && chainValid,
  };
}

export interface ChainVerifyResult {
  ok: boolean;
  count: number;
  records: VerifyResult[];
}

/** Verify a full per-profile chain, ordered by ascending sequence. */
export function verifyChain(records: VerifyRecord[]): ChainVerifyResult {
  const ordered = [...records].sort((a, b) => a.sequence - b.sequence);
  const results: VerifyResult[] = [];
  let expectedPrev: string | null = null;
  for (const rec of ordered) {
    const r = verifyOne(rec, expectedPrev);
    results.push(r);
    expectedPrev = rec.contentHash;
  }
  return { ok: results.every((r) => r.ok), count: results.length, records: results };
}

function timingSafeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/** High-entropy share/api tokens + their storable hash. */
export function newToken(bytes = 24): { token: string; hash: string } {
  const token = crypto.randomBytes(bytes).toString("base64url");
  return { token, hash: sha256(token) };
}

export function hashToken(token: string): string {
  return sha256(token);
}
