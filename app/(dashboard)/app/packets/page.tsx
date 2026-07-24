import Link from "next/link";
import { FileText } from "lucide-react";
import { requireSession } from "@/lib/authz";
import { listPackets } from "@/lib/data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { fmtDate } from "@/lib/format";

export const metadata = { title: "Appeal packets" };

export default async function PacketsPage() {
  const s = await requireSession();
  const rows = await listPackets(s.orgId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Appeal packets</h1>
        <p className="text-sm text-muted-foreground">
          Dated, evidence-backed packets you can seal, share and print for a Google appeal.
        </p>
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="grid size-12 place-items-center rounded-lg bg-primary/10 text-primary">
              <FileText className="size-6" />
            </div>
            <h2 className="text-lg font-semibold">No appeal packets yet</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              Packets are built from incidents. Open an incident and click &ldquo;Build appeal packet&rdquo; to
              generate a draft with the relevant snapshots and detected changes pre-attached.
            </p>
            <Button asChild className="mt-2">
              <Link href="/app/incidents">Go to incidents</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(({ packet, profileName }) => (
            <Link key={packet.id} href={`/app/packets/${packet.id}`}>
              <Card className="h-full transition-colors hover:border-primary/50">
                <CardContent className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold leading-snug">{packet.title}</h3>
                    <Badge variant={packet.status === "sealed" ? "success" : "secondary"} className="shrink-0">
                      {packet.status === "sealed" ? "Sealed" : "Draft"}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{profileName}</p>
                  <p className="text-xs text-muted-foreground">Created {fmtDate(packet.createdAt)}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
