import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  Camera,
  ShieldAlert,
  ShieldCheck,
  Star,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/severity-badge";
import { requireSession } from "@/lib/authz";
import { dashboardStats, listAlerts, listIncidents, listProfiles } from "@/lib/data";
import { fmtRating, fmtRelative } from "@/lib/format";

export const metadata = { title: "Dashboard · GMBVault" };

function StatTile({
  icon: Icon,
  label,
  value,
  tone = "default",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  tone?: "default" | "destructive";
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4">
        <div
          className={
            tone === "destructive"
              ? "grid size-10 shrink-0 place-items-center rounded-lg bg-destructive/10 text-destructive"
              : "grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"
          }
        >
          <Icon className="size-5" />
        </div>
        <div>
          <p className={tone === "destructive" && value > 0 ? "text-2xl font-bold text-destructive" : "text-2xl font-bold"}>
            {value}
          </p>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  const s = await requireSession();
  const [stats, profiles, incidents, alerts] = await Promise.all([
    dashboardStats(s.orgId),
    listProfiles(s.orgId),
    listIncidents(s.orgId),
    listAlerts(s.orgId, 6),
  ]);
  const openIncidents = incidents.filter((i) => i.incident.status === "open");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Everything GMBVault is protecting for {s.name}&apos;s workspace, at a glance.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatTile icon={ShieldCheck} label="Protected profiles" value={stats.profiles} />
        <StatTile icon={Camera} label="Snapshots captured" value={stats.snapshots} />
        <StatTile icon={ShieldAlert} label="Open incidents" value={stats.openIncidents} tone="destructive" />
        <StatTile icon={Bell} label="Unread alerts" value={stats.unreadAlerts} />
        <StatTile icon={Star} label="Protected reviews" value={stats.protectedReviews} />
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Profiles</h2>
        {profiles.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No profiles yet. Once a Google Business Profile is connected, it will show up here.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {profiles.map((p) => (
              <Link key={p.id} href={`/app/profiles/${p.id}`}>
                <Card className="h-full transition-colors hover:border-primary/50">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base">{p.name}</CardTitle>
                      <StatusBadge status={p.status} />
                    </div>
                    <p className="text-xs text-muted-foreground">{p.primaryCategory}</p>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Star className="size-4 text-[var(--warning)]" />
                      <span className="font-medium">{fmtRating(p.latestRating)}</span>
                      <span className="text-muted-foreground">({p.latestReviewCount} reviews)</span>
                    </div>
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span>{p.snapshotCount} snapshots</span>
                      {p.openIncidents > 0 ? (
                        <Badge variant="destructive">{p.openIncidents} open incident{p.openIncidents === 1 ? "" : "s"}</Badge>
                      ) : (
                        <span className="text-xs">Healthy</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldAlert className="size-4" /> Open incidents
              </CardTitle>
              <Link href="/app/incidents" className="text-xs font-medium text-primary hover:underline">
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {openIncidents.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No incidents — your profiles are healthy.</p>
            ) : (
              <ul className="space-y-2">
                {openIncidents.map(({ incident, profileName }) => (
                  <li key={incident.id}>
                    <Link
                      href={`/app/incidents/${incident.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm transition-colors hover:bg-muted/50"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{incident.title}</p>
                        <p className="text-xs text-muted-foreground">{profileName} · {fmtRelative(incident.detectedAt)}</p>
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
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="size-4" /> Recent alerts
              </CardTitle>
              <Link href="/app/alerts" className="text-xs font-medium text-primary hover:underline">
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {alerts.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No alerts yet.</p>
            ) : (
              <ul className="space-y-2">
                {alerts.map(({ alert, profileName }) => (
                  <li key={alert.id} className="rounded-lg border p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{profileName}</span>
                      <span className="text-xs text-muted-foreground">{fmtRelative(alert.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-muted-foreground">{alert.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
