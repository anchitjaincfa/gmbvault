import { Card, CardContent } from "@/components/ui/card";
import { ApiKeysPanel } from "@/components/settings/api-keys-panel";
import { requireSession, canManage } from "@/lib/authz";
import { listApiKeys } from "@/lib/data";

export const metadata = { title: "API access" };

export default async function ApiSettingsPage() {
  const s = await requireSession();
  const manage = canManage(s.role);
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const rawKeys = await listApiKeys(s.orgId);
  const keys = rawKeys.map((k) => ({
    id: k.id,
    label: k.label,
    prefix: k.prefix,
    createdAt: k.createdAt,
    lastUsedAt: k.lastUsedAt,
    revokedAt: k.revokedAt,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">API access</h1>
        <p className="text-sm text-muted-foreground">
          Read-only access to your profiles from scripts or external tools.
        </p>
      </div>

      <Card>
        <CardContent className="space-y-3">
          <h2 className="text-lg font-semibold">Using the API</h2>
          <p className="text-sm text-muted-foreground">
            Every key grants read access to this workspace&apos;s profiles. Send it as a bearer
            token in the <code className="rounded bg-muted px-1 py-0.5 text-xs">Authorization</code>{" "}
            header.
          </p>
          <pre className="overflow-x-auto rounded-md border bg-muted p-3 text-xs">
{`curl ${appUrl}/api/v1/profiles \\
  -H "Authorization: Bearer gmbv_..."`}
          </pre>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <ApiKeysPanel keys={keys} canManage={manage} />
        </CardContent>
      </Card>
    </div>
  );
}
