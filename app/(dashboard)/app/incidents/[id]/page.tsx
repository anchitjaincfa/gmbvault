import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RenderedSnapshot } from "@/components/rendered-snapshot";
import { IncidentActions } from "@/components/incident-actions";
import { SeverityBadge } from "@/components/severity-badge";
import { requireSession } from "@/lib/authz";
import { getIncident } from "@/lib/data";
import { fmtDateTime } from "@/lib/format";
import type { SnapshotStateV1 } from "@/lib/gbp/types";

export const metadata = { title: "Incident · GMBVault" };

function renderValue(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "object") {
    const s = JSON.stringify(v);
    return s.length > 140 ? `${s.slice(0, 140)}…` : s;
  }
  return String(v);
}

export default async function IncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireSession();
  const data = await getIncident(s.orgId, id);
  if (!data) notFound();

  const { incident, profile, changes, baseline, incidentSnap } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {profile && <Link href={`/app/profiles/${profile.id}`} className="hover:underline">{profile.name}</Link>}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">{incident.title}</h1>
            <Badge variant="outline" className="capitalize">{incident.type.replace(/_/g, " ")}</Badge>
            <Badge variant={incident.status === "open" ? "destructive" : "secondary"} className="capitalize">{incident.status}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">Detected {fmtDateTime(incident.detectedAt)}</p>
        </div>
        <IncidentActions incidentId={incident.id} status={incident.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle className="text-base">Before</CardTitle>
            <p className="text-xs text-muted-foreground">
              {baseline ? fmtDateTime(baseline.takenAt) : "No baseline snapshot"}
            </p>
          </CardHeader>
          <CardContent>
            {baseline ? (
              <RenderedSnapshot state={baseline.state as SnapshotStateV1} compact />
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">No baseline snapshot recorded for this incident.</p>
            )}
          </CardContent>
        </Card>
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle className="text-base">After</CardTitle>
            <p className="text-xs text-muted-foreground">
              {incidentSnap ? fmtDateTime(incidentSnap.takenAt) : "No incident snapshot"}
            </p>
          </CardHeader>
          <CardContent>
            {incidentSnap ? (
              <RenderedSnapshot state={incidentSnap.state as SnapshotStateV1} compact />
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">No incident snapshot recorded.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="size-4" /> What changed
          </CardTitle>
        </CardHeader>
        <CardContent>
          {changes.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No field-level changes recorded for this incident.</p>
          ) : (
            <ul className="space-y-2">
              {changes.map((c) => (
                <li key={c.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex items-center gap-2">
                    <SeverityBadge severity={c.severity} />
                    <span className="font-medium capitalize">{c.type.replace(/_/g, " ")}</span>
                    {c.fieldPath && <span className="text-xs text-muted-foreground">({c.fieldPath})</span>}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground">
                    <span className="break-all rounded bg-muted px-1.5 py-0.5">{renderValue(c.before)}</span>
                    <ArrowRight className="size-3 shrink-0" />
                    <span className="break-all rounded bg-muted px-1.5 py-0.5">{renderValue(c.after)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
