import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, Printer } from "lucide-react";
import { requireSession } from "@/lib/authz";
import { getPacket, getSnapshot } from "@/lib/data";
import { listShareLinksForPacket, type PacketManifest } from "@/lib/packets";
import { savePacket } from "@/lib/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RenderedSnapshot } from "@/components/rendered-snapshot";
import { PacketActions } from "@/components/packet-actions";
import { fmtDate, fmtDateTime, SEVERITY_LABELS } from "@/lib/format";
import type { SnapshotStateV1 } from "@/lib/gbp/types";

export const metadata = { title: "Appeal packet" };

export default async function PacketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireSession();
  const data = await getPacket(s.orgId, id);
  if (!data) notFound();
  const { packet, profile, versions } = data;

  const latestVersion = versions[0] ?? null;
  const manifest = (latestVersion?.manifest as PacketManifest | undefined) ?? null;

  const snapshotStates: { id: string; sequence: number; contentHash: string; takenAt: string; state: SnapshotStateV1 | null }[] = [];
  if (manifest) {
    for (const snap of manifest.snapshots) {
      const full = await getSnapshot(snap.id);
      snapshotStates.push({ ...snap, state: full?.state ?? null });
    }
  }

  const shareLinkRows = await listShareLinksForPacket(id);
  const shareLinks = shareLinkRows.map((r) => ({
    id: r.link.id,
    version: r.version,
    createdAt: r.link.createdAt,
    revokedAt: r.link.revokedAt,
    expiresAt: r.link.expiresAt,
    lastViewedAt: r.link.lastViewedAt,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">{packet.title}</h1>
            <Badge variant={packet.status === "sealed" ? "success" : "secondary"}>
              {packet.status === "sealed" ? "Sealed" : "Draft"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {profile?.name ?? "Unknown profile"} · Created {fmtDate(packet.createdAt)}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={`/app/packets/${id}/print`} target="_blank">
            <Printer className="size-4" /> Print / Save as PDF
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Packet details</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={savePacket.bind(null, id)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="title">Title</Label>
              <Input id="title" name="title" defaultValue={packet.title} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="coverLetter">Cover letter</Label>
              <Textarea id="coverLetter" name="coverLetter" defaultValue={packet.coverLetter} rows={10} />
            </div>
            <Button type="submit">Save</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Seal &amp; share</CardTitle>
        </CardHeader>
        <CardContent>
          <PacketActions packetId={id} shareLinks={shareLinks} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Included evidence</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {!manifest ? (
            <div className="flex items-start gap-3 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p>
                This draft hasn&rsquo;t been sealed yet. Seal to snapshot the current evidence — sealing locks in an
                immutable, hash-verified version of the included snapshots and detected changes.
              </p>
            </div>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                Showing evidence from sealed version {latestVersion?.version} (contentHash{" "}
                <span className="font-mono">{latestVersion?.contentHash.slice(0, 16)}…</span>) — sealed{" "}
                {fmtDateTime(manifest.sealedAt)}.
              </p>

              <div className="space-y-4">
                {snapshotStates.map((snap) => (
                  <div key={snap.id} className="space-y-2">
                    <p className="text-sm font-medium">
                      Snapshot #{snap.sequence} · {fmtDateTime(snap.takenAt)}
                    </p>
                    {snap.state ? (
                      <RenderedSnapshot state={snap.state} compact />
                    ) : (
                      <p className="text-sm text-muted-foreground">Snapshot data unavailable.</p>
                    )}
                  </div>
                ))}
              </div>

              {manifest.changes.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-medium">Detected changes</p>
                  <div className="space-y-2">
                    {manifest.changes.map((c) => (
                      <div key={c.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                        <span>{c.type.replace(/_/g, " ")}</span>
                        <Badge
                          variant={c.severity === "critical" ? "destructive" : c.severity === "warning" ? "warning" : "secondary"}
                        >
                          {SEVERITY_LABELS[c.severity] ?? c.severity}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {versions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Version history</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {versions.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                <div>
                  <span className="font-medium">Version {v.version}</span>
                  <span className="ml-2 text-xs text-muted-foreground">Sealed {fmtDateTime(v.createdAt)}</span>
                </div>
                <span className="break-all font-mono text-xs text-muted-foreground">{v.contentHash.slice(0, 20)}…</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
