import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, FileJson, GitCompare, ShieldCheck, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RenderedSnapshot } from "@/components/rendered-snapshot";
import { EvidenceReceipt } from "@/components/evidence-receipt";
import { requireSession } from "@/lib/authz";
import { getSnapshot, listSnapshots, snapshotOrgId } from "@/lib/data";
import { verifySnapshotReceipt } from "@/lib/verify";
import { fmtDateTime, shortHash } from "@/lib/format";

export const metadata = { title: "Snapshot · GMBVault" };

export default async function SnapshotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireSession();

  const orgId = await snapshotOrgId(id);
  if (!orgId || orgId !== s.orgId) notFound();

  const data = await getSnapshot(id);
  if (!data) notFound();

  const receipt = await verifySnapshotReceipt(id);
  const siblings = await listSnapshots(data.snapshot.profileId, 500);
  const sorted = [...siblings].sort((a, b) => a.sequence - b.sequence);
  const idx = sorted.findIndex((snap) => snap.id === id);
  const prev = idx > 0 ? sorted[idx - 1] : null;
  const next = idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            <Link href={`/app/profiles/${data.snapshot.profileId}`} className="hover:underline">{data.profile?.name}</Link>
          </p>
          <h1 className="text-2xl font-bold">Snapshot #{data.snapshot.sequence}</h1>
          <p className="text-sm text-muted-foreground">Captured {fmtDateTime(data.snapshot.takenAt)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {prev ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/app/snapshots/${prev.id}`}><ChevronLeft className="size-4" /> Previous</Link>
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled>
              <ChevronLeft className="size-4" /> Previous
            </Button>
          )}
          {next ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/app/snapshots/${next.id}`}>Next <ChevronRight className="size-4" /></Link>
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled>
              Next <ChevronRight className="size-4" />
            </Button>
          )}
          {prev && (
            <Button asChild size="sm">
              <Link href={`/app/compare?a=${prev.id}&b=${id}`}>
                <GitCompare className="size-4" /> Compare to previous
              </Link>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link href={`/app/profiles/${data.snapshot.profileId}/snapshots`}>
              <ShieldCheck className="size-4" /> Verify chain
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <RenderedSnapshot state={data.state} />

        <div className="space-y-4">
          <EvidenceReceipt
            sequence={data.snapshot.sequence}
            contentHash={data.snapshot.contentHash}
            previousHash={data.snapshot.previousHash}
            signature={data.snapshot.signature}
            signatureAlgorithm={data.snapshot.signatureAlgorithm}
            signingKeyId={data.snapshot.signingKeyId}
            capturedAt={fmtDateTime(data.snapshot.takenAt)}
            verdict={receipt?.verdict}
          />

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileJson className="size-4" /> Capture manifest
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {data.captureResults.length === 0 ? (
                <p className="text-muted-foreground">No capture manifest recorded.</p>
              ) : (
                data.captureResults.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg border p-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium capitalize">{r.resourceType}</span>
                      <Badge variant={r.completeness === "complete" ? "success" : r.completeness === "partial" ? "warning" : "destructive"}>
                        {r.completeness}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{r.itemCount} items</span>
                      <span className="font-mono">{shortHash(r.rawDigest)}</span>
                    </div>
                  </div>
                ))
              )}
              <div className="flex items-center gap-2 border-t pt-3 text-muted-foreground">
                <Star className="size-4 text-[var(--warning)]" />
                {data.reviews.length} review{data.reviews.length === 1 ? "" : "s"} captured in this snapshot
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
