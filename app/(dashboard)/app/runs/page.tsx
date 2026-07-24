import { Activity } from "lucide-react";
import { requireSession } from "@/lib/authz";
import { listRuns } from "@/lib/data";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Activity" };

const STATUS_VARIANT: Record<string, "success" | "warning" | "destructive" | "secondary"> = {
  ok: "success",
  partial: "warning",
  error: "destructive",
  running: "secondary",
  queued: "secondary",
  skipped: "secondary",
};

function duration(startedAt: Date, finishedAt: Date | null): string {
  if (!finishedAt) return "—";
  const seconds = Math.max(0, (finishedAt.getTime() - startedAt.getTime()) / 1000);
  return `${seconds.toFixed(1)}s`;
}

export default async function RunsPage() {
  const s = await requireSession();
  const rows = await listRuns(s.orgId, 80);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Activity</h1>
        <p className="text-sm text-muted-foreground">
          Every snapshot run across your profiles, scheduled and on demand.
        </p>
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="grid size-12 place-items-center rounded-lg bg-primary/10 text-primary">
              <Activity className="size-6" />
            </div>
            <h2 className="text-lg font-semibold">No activity yet</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              Snapshot runs will show up here once your first backup completes.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent>
            <Table>
              <TableCaption>
                Snapshots run on a daily schedule and whenever you trigger one on demand from a profile.
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Profile</TableHead>
                  <TableHead>Trigger</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Items backed up</TableHead>
                  <TableHead>Duration</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(({ run, profileName }) => (
                  <TableRow key={run.id}>
                    <TableCell className="font-medium">{profileName}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {run.trigger}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[run.status] ?? "secondary"} className="capitalize">
                        {run.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{fmtDateTime(run.startedAt)}</TableCell>
                    <TableCell>{run.itemsBackedUp}</TableCell>
                    <TableCell>{duration(run.startedAt, run.finishedAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
