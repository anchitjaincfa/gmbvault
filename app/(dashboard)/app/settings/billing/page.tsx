import { Camera, Info, ShieldAlert, ShieldCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PlanSelector } from "@/components/settings/plan-selector";
import { requireSession, canManage } from "@/lib/authz";
import { dashboardStats, getOrg } from "@/lib/data";

export const metadata = { title: "Billing & plan" };

export default async function BillingPage() {
  const s = await requireSession();
  const [org, stats] = await Promise.all([getOrg(s.orgId), dashboardStats(s.orgId)]);
  const manage = canManage(s.role);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Billing & plan</h1>
        <p className="text-sm text-muted-foreground">
          Usage summary and plan selection for {org?.name ?? "your organization"}.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.profiles}</p>
              <p className="text-sm text-muted-foreground">Profiles in use</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <Camera className="size-5" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.snapshots}</p>
              <p className="text-sm text-muted-foreground">Snapshots captured</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-destructive/10 text-destructive">
              <ShieldAlert className="size-5" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.openIncidents}</p>
              <p className="text-sm text-muted-foreground">Open incidents</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Plan</h2>
        <PlanSelector current={org?.plan ?? "free"} canManage={manage} />
      </div>

      <p className="flex items-start gap-2 rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        This is a demo workspace — switching plans updates your workspace record only. No real
        payment method is charged.
      </p>
    </div>
  );
}
