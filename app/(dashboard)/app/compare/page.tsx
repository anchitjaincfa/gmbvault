import Link from "next/link";
import { notFound } from "next/navigation";
import { GitCompare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RenderedSnapshot } from "@/components/rendered-snapshot";
import { SeverityBadge } from "@/components/severity-badge";
import { requireSession, assertProfileInOrg } from "@/lib/authz";
import { getSnapshot, listSnapshots, snapshotOrgId } from "@/lib/data";
import { computeDiff } from "@/lib/diff";
import { fmtDateTime, fmtRating, shortHash } from "@/lib/format";

export const metadata = { title: "Compare snapshots · GMBVault" };

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string; profile?: string }>;
}) {
  const { a, b, profile: profileId } = await searchParams;
  const s = await requireSession();

  if (a && b) {
    const [aOrg, bOrg] = await Promise.all([snapshotOrgId(a), snapshotOrgId(b)]);
    if (!aOrg || !bOrg || aOrg !== s.orgId || bOrg !== s.orgId) notFound();

    const [aData, bData] = await Promise.all([getSnapshot(a), getSnapshot(b)]);
    if (!aData || !bData) notFound();

    const diff = computeDiff({
      prev: { state: aData.state },
      next: { state: bData.state, completeness: "complete", incompleteResources: [] },
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Compare snapshots</h1>
            <p className="text-sm text-muted-foreground">
              <Link href={`/app/profiles/${aData.snapshot.profileId}`} className="hover:underline">{aData.profile?.name}</Link>
              {" "}· #{aData.snapshot.sequence} vs #{bData.snapshot.sequence}
            </p>
          </div>
          <Link
            href={`/app/profiles/${aData.snapshot.profileId}/snapshots`}
            className="text-sm font-medium text-primary hover:underline"
          >
            Pick different snapshots
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">A — #{aData.snapshot.sequence}</span>
              <span className="text-xs text-muted-foreground">{fmtDateTime(aData.snapshot.takenAt)}</span>
            </div>
            <RenderedSnapshot state={aData.state} compact />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">B — #{bData.snapshot.sequence}</span>
              <span className="text-xs text-muted-foreground">{fmtDateTime(bData.snapshot.takenAt)}</span>
            </div>
            <RenderedSnapshot state={bData.state} compact />
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GitCompare className="size-4" /> What changed
            </CardTitle>
          </CardHeader>
          <CardContent>
            {diff.status === "suppressed" ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Diff suppressed — capture was incomplete for: {diff.incompleteResources.join(", ") || "unknown resources"}.
              </p>
            ) : diff.changes.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No differences between these two snapshots.</p>
            ) : (
              <ul className="space-y-2">
                {diff.changes.map((c) => (
                  <li key={c.fingerprint} className="rounded-lg border p-3 text-sm">
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={c.severity} />
                      <span className="font-medium capitalize">{c.type.replace(/_/g, " ")}</span>
                    </div>
                    <p className="mt-1 text-muted-foreground">{c.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Picker mode — no a/b yet.
  const profile = profileId ? await assertProfileInOrg(profileId, s.orgId) : null;

  if (profileId && !profile) notFound();

  const snapshots = profile ? await listSnapshots(profile.id, 200) : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Compare snapshots</h1>
        <p className="text-sm text-muted-foreground">
          {profile
            ? `Choose two snapshots of ${profile.name} to compare side by side.`
            : "Open this page from a profile's snapshot history to compare two captures."}
        </p>
      </div>

      {!profile ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No profile selected. Go to a profile&apos;s snapshot history and use &quot;Compare snapshots&quot;.
          </CardContent>
        </Card>
      ) : snapshots.length < 2 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            This profile needs at least two snapshots before you can compare.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pick snapshot A and B</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Captured</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Hash</TableHead>
                  <TableHead className="text-right">Set as</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {snapshots.map((snap) => (
                  <TableRow key={snap.id}>
                    <TableCell>
                      {snap.id === a && <Badge className="mr-1">A</Badge>}
                      {snap.id === b && <Badge className="mr-1">B</Badge>}
                      #{snap.sequence}
                    </TableCell>
                    <TableCell>{fmtDateTime(snap.takenAt)}</TableCell>
                    <TableCell>{fmtRating(snap.rating)}</TableCell>
                    <TableCell className="font-mono text-xs">{shortHash(snap.contentHash)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Link
                          href={`/app/compare?profile=${profile.id}&a=${snap.id}${b ? `&b=${b}` : ""}`}
                          className="rounded-md border px-2 py-1 text-xs font-medium hover:bg-muted"
                        >
                          A
                        </Link>
                        <Link
                          href={`/app/compare?profile=${profile.id}&b=${snap.id}${a ? `&a=${a}` : ""}`}
                          className="rounded-md border px-2 py-1 text-xs font-medium hover:bg-muted"
                        >
                          B
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {a && b && (
              <div className="mt-4 flex justify-end">
                <Link
                  href={`/app/compare?a=${a}&b=${b}`}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <GitCompare className="size-4" /> Compare A vs B
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
