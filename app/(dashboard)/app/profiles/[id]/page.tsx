import Link from "next/link";
import { notFound } from "next/navigation";
import { Camera, MapPin, ShieldAlert, Star, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RatingChart } from "@/components/charts/rating-chart";
import { ReviewsChart } from "@/components/charts/reviews-chart";
import { ProfileActions } from "@/components/profile-actions";
import { SeverityBadge, StatusBadge } from "@/components/severity-badge";
import { requireSession, assertProfileInOrg } from "@/lib/authz";
import { listIncidents, listSnapshots, profileChanges, ratingHistory } from "@/lib/data";
import { fmtDateTime, fmtRating, fmtRelative, shortHash } from "@/lib/format";

export const metadata = { title: "Profile · GMBVault" };

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireSession();
  const profile = await assertProfileInOrg(id, s.orgId);
  if (!profile) notFound();

  const [history, snapshots, changes, incidents] = await Promise.all([
    ratingHistory(id),
    listSnapshots(id, 12),
    profileChanges(id, 15),
    listIncidents(s.orgId),
  ]);

  const openIncidents = incidents.filter((i) => i.incident.profileId === id && i.incident.status === "open");
  const latest = snapshots[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{profile.name}</h1>
            <StatusBadge status={profile.status} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5"><MapPin className="size-3.5" /> {profile.address}</span>
            <span className="flex items-center gap-1.5"><Tag className="size-3.5" /> {profile.primaryCategory}</span>
            <span className="font-mono text-xs">{profile.externalLocationId}</span>
          </div>
        </div>
        <ProfileActions profileId={profile.id} status={profile.status} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent>
            <p className="flex items-center gap-2 text-2xl font-bold">
              <Star className="size-5 text-[var(--warning)]" /> {fmtRating(latest?.rating)}
            </p>
            <p className="text-sm text-muted-foreground">Latest rating</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-2xl font-bold">{latest?.reviewCount ?? 0}</p>
            <p className="text-sm text-muted-foreground">Reviews</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-2xl font-bold">{latest?.photoCount ?? 0}</p>
            <p className="text-sm text-muted-foreground">Photos</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-2xl font-bold">{latest ? fmtRelative(latest.takenAt) : "—"}</p>
            <p className="text-sm text-muted-foreground">Last captured</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Rating over time</CardTitle>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No snapshots yet.</p>
            ) : (
              <RatingChart data={history} />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Review count over time</CardTitle>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No snapshots yet.</p>
            ) : (
              <ReviewsChart data={history} />
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="size-4" /> Open incidents
          </CardTitle>
        </CardHeader>
        <CardContent>
          {openIncidents.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No incidents — this profile is healthy.</p>
          ) : (
            <ul className="space-y-2">
              {openIncidents.map(({ incident }) => (
                <li key={incident.id}>
                  <Link
                    href={`/app/incidents/${incident.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm transition-colors hover:bg-muted/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{incident.title}</p>
                      <p className="text-xs text-muted-foreground">{fmtRelative(incident.detectedAt)}</p>
                    </div>
                    <Badge variant="destructive" className="shrink-0">{incident.type.replace(/_/g, " ")}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent changes</CardTitle>
        </CardHeader>
        <CardContent>
          {changes.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No changes detected yet.</p>
          ) : (
            <ul className="space-y-2">
              {changes.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/app/snapshots/${c.toSnapshotId}`}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm transition-colors hover:bg-muted/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <SeverityBadge severity={c.severity} />
                      <span className="truncate capitalize">{c.type.replace(/_/g, " ")}</span>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">{fmtRelative(c.detectedAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Camera className="size-4" /> Snapshot history
            </CardTitle>
            <Link href={`/app/profiles/${id}/snapshots`} className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {snapshots.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No snapshots captured yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Captured</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Reviews</TableHead>
                  <TableHead>Completeness</TableHead>
                  <TableHead>Content hash</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {snapshots.map((snap) => (
                  <TableRow key={snap.id} className="cursor-pointer">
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
