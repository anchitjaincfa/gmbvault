import Link from "next/link";
import { Bell } from "lucide-react";
import { requireSession } from "@/lib/authz";
import { listAlerts, unreadAlertCount } from "@/lib/data";
import { AlertsActions } from "@/components/alerts-actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { fmtRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "Alerts" };

const LEVEL_VARIANT: Record<string, "destructive" | "warning" | "secondary"> = {
  critical: "destructive",
  warning: "warning",
  info: "secondary",
};

export default async function AlertsPage() {
  const s = await requireSession();
  const [rows, unread] = await Promise.all([listAlerts(s.orgId, 100), unreadAlertCount(s.orgId)]);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Alerts</h1>
          <p className="text-sm text-muted-foreground">
            Critical and warning changes detected across every profile in your workspace.
          </p>
        </div>
        <AlertsActions hasUnread={unread > 0} />
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="grid size-12 place-items-center rounded-lg bg-primary/10 text-primary">
              <Bell className="size-6" />
            </div>
            <h2 className="text-lg font-semibold">No alerts yet</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              You&rsquo;ll see an alert here whenever a snapshot detects a warning- or critical-severity
              change on one of your profiles.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0">
          <CardContent className="divide-y px-0">
            {rows.map(({ alert, profileName }) => {
              const isUnread = alert.readAt == null;
              const href = alert.incidentId
                ? `/app/incidents/${alert.incidentId}`
                : `/app/profiles/${alert.profileId}`;
              return (
                <Link
                  key={alert.id}
                  href={href}
                  className={cn(
                    "flex items-center gap-4 border-l-2 border-l-transparent px-6 py-4 transition-colors hover:bg-muted/50",
                    isUnread && "border-l-primary bg-primary/5",
                  )}
                >
                  <Badge variant={LEVEL_VARIANT[alert.level] ?? "secondary"} className="shrink-0 capitalize">
                    {alert.level}
                  </Badge>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{alert.message}</p>
                    <p className="text-xs text-muted-foreground">{profileName}</p>
                  </div>
                  {isUnread && (
                    <Badge variant="outline" className="shrink-0 text-primary">
                      new
                    </Badge>
                  )}
                  <span className="shrink-0 text-xs text-muted-foreground">{fmtRelative(alert.createdAt)}</span>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
