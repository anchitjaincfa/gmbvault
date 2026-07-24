import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, MailCheck } from "lucide-react";
import { eq } from "drizzle-orm";
import { Logo } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/db";
import { orgInvites, orgs } from "@/db/schema";
import { hashToken } from "@/lib/evidence";

export const metadata: Metadata = { title: "Accept invitation" };

async function findInvite(token: string) {
  try {
    const tokenHash = hashToken(token);
    const rows = await db
      .select({ invite: orgInvites, orgName: orgs.name })
      .from(orgInvites)
      .innerJoin(orgs, eq(orgs.id, orgInvites.orgId))
      .where(eq(orgInvites.tokenHash, tokenHash))
      .limit(1);
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export default async function InviteAcceptPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const found = await findInvite(token);

  return (
    <div className="grid min-h-dvh place-items-center bg-muted/30 px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <Link href="/" className="flex justify-center">
          <Logo className="text-lg" />
        </Link>

        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
              <MailCheck className="size-6" />
            </div>
            <CardTitle className="text-xl">
              {found ? "You've been invited" : "Invitation recognized"}
            </CardTitle>
            <CardDescription>
              {found
                ? `Join ${found.orgName} on GMBVault as ${found.invite.role}.`
                : "This is a demo invite link — invitations here are illustrative."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 text-center">
            {found && (
              <div className="flex items-center justify-center gap-2 text-sm">
                <span className="text-muted-foreground">Role:</span>
                <Badge variant="secondary">{found.invite.role}</Badge>
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              In this demo, invitations are recorded for reference but aren&apos;t consumed
              automatically. Sign in (or use the one-click demo login) to explore the workspace.
            </p>
            <Button asChild size="lg" className="w-full">
              <Link href="/login">
                Continue to sign in <ArrowRight className="size-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          <Link href="/" className="hover:text-foreground">← Back to home</Link>
        </p>
      </div>
    </div>
  );
}
