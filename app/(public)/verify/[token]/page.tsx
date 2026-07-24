import Link from "next/link";
import { CheckCircle2, FileWarning, XCircle } from "lucide-react";
import { resolveShareToken } from "@/lib/packets";
import { verifySnapshotReceipt } from "@/lib/verify";
import { Logo } from "@/components/logo";
import { Card, CardContent } from "@/components/ui/card";
import { EvidenceReceipt } from "@/components/evidence-receipt";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Verify evidence" };

function PublicHeader() {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-16 max-w-3xl items-center px-4">
        <Link href="/">
          <Logo />
        </Link>
      </div>
    </header>
  );
}

function PublicFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto max-w-3xl px-4 py-8 text-xs text-muted-foreground">
        Verification is GMBVault-attested: it proves the data hasn&rsquo;t been altered since capture and that the
        capture chain is unbroken. It is not an independent third-party notarization — a published-key +
        transparency-log upgrade is on the roadmap. GMBVault is not affiliated with Google.
      </div>
    </footer>
  );
}

export default async function VerifyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const resolved = await resolveShareToken(token);

  if (!resolved) {
    return (
      <div className="flex min-h-dvh flex-col">
        <PublicHeader />
        <main className="flex flex-1 items-center justify-center px-4 py-20">
          <div className="max-w-md text-center">
            <div className="mx-auto mb-4 grid size-12 place-items-center rounded-lg bg-destructive/10 text-destructive">
              <FileWarning className="size-6" />
            </div>
            <h1 className="text-xl font-semibold">This evidence link is invalid, expired, or revoked</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Ask the sender for a new share link, or contact them if you believe this is a mistake.
            </p>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  const { manifest } = resolved;
  const receipts = await Promise.all(manifest.snapshots.map((snap) => verifySnapshotReceipt(snap.id)));
  const allOk = receipts.every((r) => r?.verdict.ok);
  const verifiedCount = receipts.filter((r) => r?.verdict.ok).length;

  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl space-y-8 px-4 py-10">
          <div>
            <h1 className="text-2xl font-bold">Evidence verification</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {manifest.title} · {manifest.profile.name}
            </p>
          </div>

          <Card className={allOk ? "border-[var(--success)]/40 bg-[var(--success)]/5" : "border-destructive/40 bg-destructive/5"}>
            <CardContent className="flex items-center gap-3">
              {allOk ? (
                <CheckCircle2 className="size-6 shrink-0 text-[var(--success)]" />
              ) : (
                <XCircle className="size-6 shrink-0 text-destructive" />
              )}
              <div>
                <p className="font-semibold">
                  {allOk
                    ? `All ${manifest.snapshots.length} snapshot${manifest.snapshots.length === 1 ? "" : "s"} verified`
                    : "Verification issue detected"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {allOk
                    ? "Every snapshot's hash, signature, and chain link check out."
                    : `${verifiedCount} of ${manifest.snapshots.length} snapshots passed verification. Do not treat this evidence as intact.`}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <h2 className="text-sm font-semibold text-foreground">What this checks</h2>
              <p>
                <strong className="text-foreground">Hash intact</strong> — the captured data hasn&rsquo;t changed
                since it was sealed; recomputing its hash still matches the recorded content hash.
              </p>
              <p>
                <strong className="text-foreground">Signature valid</strong> — the snapshot was signed with a
                GMBVault signing key at capture time, and that signature still checks out.
              </p>
              <p>
                <strong className="text-foreground">Chain linked</strong> — the snapshot correctly references the
                hash of the snapshot before it, so nothing could be inserted, removed, or reordered undetected.
              </p>
            </CardContent>
          </Card>

          <div className="space-y-6">
            {manifest.snapshots.map((snap, i) => {
              const r = receipts[i];
              if (!r) {
                return (
                  <div key={snap.id} className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
                    Snapshot #{snap.sequence} could not be located for verification.
                  </div>
                );
              }
              return (
                <EvidenceReceipt
                  key={snap.id}
                  sequence={r.snapshot.sequence}
                  contentHash={r.snapshot.contentHash}
                  previousHash={r.snapshot.previousHash}
                  signature={r.snapshot.signature}
                  signatureAlgorithm={r.snapshot.signatureAlgorithm}
                  signingKeyId={r.snapshot.signingKeyId}
                  capturedAt={fmtDateTime(r.snapshot.takenAt)}
                  verdict={r.verdict}
                />
              );
            })}
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
