import Link from "next/link";
import { notFound } from "next/navigation";
import { GitCompare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireSession, assertProfileInOrg } from "@/lib/authz";
import { listSnapshots } from "@/lib/data";
import { fmtDateTime, fmtRating, shortHash } from "@/lib/format";

export const metadata = { title: "Snapshot history · GMBVault" };

export default async function ProfileSnapshotsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireSession();
  const profile = await assertProfileInOrg(id, s.orgId);
  if (!profile) notFound();

  const snapshots = await listSnapshots(id, 200);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Snapshot history</h1>
          <p className="text-sm text-muted-foreground">
            Every capture ever taken of <Link href={`/app/profiles/${id}`} className="font-medium text-primary hover:underline">{profile.name}</Link>, oldest to newest hash-chained.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={`/app/compare?profile=${id}`}>
            <GitCompare className="size-4" /> Compare snapshots
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{snapshots.length} snapshot{snapshots.length === 1 ? "" : "s"}</CardTitle>
        </CardHeader>
        <CardContent>
          {snapshots.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No snapshots captured yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Captured</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Reviews</TableHead>
                  <TableHead>Photos</TableHead>
                  <TableHead>Completeness</TableHead>
                  <TableHead>Content hash</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {snapshots.map((snap) => (
                  <TableRow key={snap.id}>
                    <TableCell>
                      <Link href={`/app/snapshots/${snap.id}`} className="block">#{snap.sequence}</Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/app/snapshots/${snap.id}`} className="block">{fmtDateTime(snap.takenAt)}</Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/app/snapshots/${snap.id}`} className="block">{fmtRating(snap.rating)}</Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/app/snapshots/${snap.id}`} className="block">{snap.reviewCount}</Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/app/snapshots/${snap.id}`} className="block">{snap.photoCount}</Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/app/snapshots/${snap.id}`} className="block">
                        <Badge variant={snap.completeness === "complete" ? "success" : snap.completeness === "partial" ? "warning" : "destructive"}>
                          {snap.completeness}
                        </Badge>
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      <Link href={`/app/snapshots/${snap.id}`} className="block">{shortHash(snap.contentHash)}</Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
