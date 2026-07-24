import Link from "next/link";
import { ArrowRight, FileWarning, ShieldCheck } from "lucide-react";
import { resolveShareToken } from "@/lib/packets";
import { Logo } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { fmtDate, fmtDateTime, SEVERITY_LABELS } from "@/lib/format";

export const metadata = { title: "Evidence packet" };

function PublicHeader() {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-16 max-w-3xl items-center px-4">
        <Link href="/">
          <Logo />
        </Link>
      </div>
    </header>
  );
}

function PublicFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto max-w-3xl px-4 py-8 text-xs text-muted-foreground">
        This page attests GMBVault-verified integrity of the captured evidence. GMBVault is an independent
        evidence-vault service and is not affiliated with, endorsed by, or issued by Google.
      </div>
    </footer>
  );
}

export default async function PublicPacketPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const resolved = await resolveShareToken(token);

  if (!resolved) {
    return (
      <div className="flex min-h-dvh flex-col">
        <PublicHeader />
        <main className="flex flex-1 items-center justify-center px-4 py-20">
          <div className="max-w-md text-center">
            <div className="mx-auto mb-4 grid size-12 place-items-center rounded-lg bg-destructive/10 text-destructive">
              <FileWarning className="size-6" />
            </div>
            <h1 className="text-xl font-semibold">This evidence link is invalid, expired, or revoked</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Ask the sender for a new share link, or contact them if you believe this is a mistake.
            </p>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  const { manifest } = resolved;

  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl space-y-8 px-4 py-10">
          <div>
            <Badge variant="secondary" className="mb-3 gap-1.5">
              <ShieldCheck className="size-3" /> Sealed evidence packet · shared read-only
            </Badge>
            <h1 className="text-2xl font-bold">{manifest.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {manifest.profile.name} · Location ID {manifest.profile.externalLocationId}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Sealed {fmtDate(manifest.sealedAt)}</p>
          </div>

          {resolved.packetVersion.coverLetter && (
            <Card>
              <CardContent>
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Cover letter
                </h2>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{resolved.packetVersion.coverLetter}</p>
              </CardContent>
            </Card>
          )}

          <div>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Included snapshots
            </h2>
            <div className="space-y-2">
              {manifest.snapshots.map((snap) => (
                <a
                  key={snap.id}
                  href={`/verify/${token}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm transition-colors hover:border-primary/50"
                >
                  <div>
                    <span className="font-medium">Snapshot #{snap.sequence}</span>
                    <span className="ml-2 text-muted-foreground">{fmtDateTime(snap.takenAt)}</span>
                  </div>
                  <span className="break-all font-mono text-xs text-muted-foreground">{snap.contentHash.slice(0, 20)}…</span>
                </a>
              ))}
            </div>
          </div>

          {manifest.changes.length > 0 && (
            <div>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Detected changes
              </h2>
              <div className="space-y-2">
                {manifest.changes.map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                    <span>{c.type.replace(/_/g, " ")}</span>
                    <Badge variant={c.severity === "critical" ? "destructive" : c.severity === "warning" ? "warning" : "secondary"}>
                      {SEVERITY_LABELS[c.severity] ?? c.severity}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Card className="border-primary/40 bg-primary/5">
            <CardContent className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-semibold">Verify this evidence</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Independently check that every snapshot&rsquo;s hash, signature, and chain link are intact.
                </p>
              </div>
              <Button asChild>
                <Link href={`/verify/${token}`}>
                  Verify this evidence <ArrowRight className="size-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
