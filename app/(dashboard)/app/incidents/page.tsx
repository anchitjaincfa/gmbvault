import Link from "next/link";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireSession } from "@/lib/authz";
import { listIncidents } from "@/lib/data";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Incidents · GMBVault" };

export default async function IncidentsPage() {
  const s = await requireSession();
  const incidents = await listIncidents(s.orgId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Incidents</h1>
        <p className="text-sm text-muted-foreground">Detected suspensions, review-bomb attacks, and other tampering across every protected profile.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="size-4" /> {incidents.length} incident{incidents.length === 1 ? "" : "s"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {incidents.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <ShieldCheck className="size-8 text-[var(--success)]" />
              <p className="text-sm text-muted-foreground">No incidents — your profiles are healthy.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Profile</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Detected</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {incidents.map(({ incident, profileName }) => (
                  <TableRow key={incident.id}>
                    <TableCell>
                      <Link href={`/app/incidents/${incident.id}`} className="block font-medium hover:underline">
                        {incident.title}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/app/incidents/${incident.id}`} className="block">{profileName}</Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/app/incidents/${incident.id}`} className="block">
                        <Badge variant="outline" className="capitalize">{incident.type.replace(/_/g, " ")}</Badge>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/app/incidents/${incident.id}`} className="block">
                        <Badge variant={incident.status === "open" ? "destructive" : "secondary"} className="capitalize">
                          {incident.status}
                        </Badge>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/app/incidents/${incident.id}`} className="block text-muted-foreground">
                        {fmtDateTime(incident.detectedAt)}
                      </Link>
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
