import { requireSession } from "@/lib/authz";
import { getOrg, unreadAlertCount } from "@/lib/data";
import { db } from "@/db";
import { incidents } from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { AppSidebar } from "@/components/app-sidebar";
import { AppTopbar } from "@/components/app-topbar";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const org = await getOrg(session.orgId);
  const unread = await unreadAlertCount(session.orgId);
  const [{ c: openIncidents }] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(incidents)
    .where(and(eq(incidents.orgId, session.orgId), eq(incidents.status, "open")));

  return (
    <div className="flex min-h-dvh bg-muted/20">
      <AppSidebar unreadAlerts={unread} openIncidents={openIncidents} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppTopbar userName={session.name} orgName={org?.name ?? "Workspace"} plan={org?.plan ?? "free"} />
        <main className="flex-1 p-4 md:p-6">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
