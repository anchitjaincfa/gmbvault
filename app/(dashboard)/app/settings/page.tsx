import Link from "next/link";
import { CreditCard, KeyRound, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { SettingsForm } from "@/components/settings/settings-form";
import { requireSession, canManage } from "@/lib/authz";
import { getOrg, getOrgSettings } from "@/lib/data";
import { PLAN_LABELS } from "@/lib/format";

export const metadata = { title: "Settings" };

const SUBPAGES = [
  { href: "/app/settings/billing", icon: CreditCard, title: "Billing & plan", body: "View usage and switch between Free, Pro and Agency." },
  { href: "/app/settings/team", icon: Users, title: "Team", body: "Manage members, roles and pending invitations." },
  { href: "/app/settings/api", icon: KeyRound, title: "API access", body: "Create and revoke API keys for the read API." },
];

export default async function SettingsPage() {
  const s = await requireSession();
  const [org, settings] = await Promise.all([getOrg(s.orgId), getOrgSettings(s.orgId)]);
  const manage = canManage(s.role);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Workspace configuration for {org?.name ?? "your organization"}.
          </p>
        </div>
        <Badge variant="secondary">{PLAN_LABELS[org?.plan ?? "free"] ?? org?.plan} plan</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {SUBPAGES.map((p) => (
          <Link key={p.href} href={p.href}>
            <Card className="h-full transition-colors hover:border-primary/50">
              <CardContent className="space-y-2">
                <div className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary">
                  <p.icon className="size-4.5" />
                </div>
                <p className="font-semibold">{p.title}</p>
                <p className="text-xs text-muted-foreground">{p.body}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <CardContent className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">General</h2>
            <p className="text-sm text-muted-foreground">
              Timezone, snapshot schedule, retention and email delivery for this workspace.
            </p>
          </div>
          <SettingsForm
            timezone={settings?.timezone ?? "America/New_York"}
            schedulePreset={settings?.schedulePreset ?? "daily"}
            defaultRetentionDays={settings?.defaultRetentionDays ?? 365}
            emailDeliveryMode={settings?.emailDeliveryMode ?? "outbox"}
            canManage={manage}
          />
        </CardContent>
      </Card>
    </div>
  );
}
