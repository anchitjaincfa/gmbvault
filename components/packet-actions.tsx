"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, ExternalLink, ShieldCheck, Trash2 } from "lucide-react";
import { sealAndShareAction, revokeShareAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fmtDateTime } from "@/lib/format";

export interface ShareLinkRow {
  id: string;
  version: number;
  createdAt: string | Date;
  revokedAt: string | Date | null;
  expiresAt: string | Date | null;
  lastViewedAt: string | Date | null;
}

export function PacketActions({ packetId, shareLinks }: { packetId: string; shareLinks: ShareLinkRow[] }) {
  const [isPending, startTransition] = useTransition();
  const [newToken, setNewToken] = useState<string | null>(null);
  const router = useRouter();

  function origin() {
    return typeof window !== "undefined" ? window.location.origin : "";
  }

  function copy(text: string) {
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success("Link copied to clipboard"))
      .catch(() => toast.error("Could not copy link"));
  }

  function handleSeal() {
    startTransition(async () => {
      try {
        const { token } = await sealAndShareAction(packetId);
        setNewToken(token);
        toast.success("Packet sealed — share link created");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Failed to seal packet");
      }
    });
  }

  function handleRevoke(linkId: string) {
    startTransition(async () => {
      try {
        await revokeShareAction(linkId, packetId);
        toast.success("Share link revoked");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Failed to revoke link");
      }
    });
  }

  const shareUrl = newToken ? `${origin()}/p/${newToken}` : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={handleSeal} disabled={isPending}>
          <ShieldCheck className="size-4" /> Seal &amp; create share link
        </Button>
      </div>

      {shareUrl && newToken && (
        <div className="space-y-2 rounded-lg border bg-muted/40 p-4 text-sm">
          <p className="font-medium">Share link ready</p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="break-all rounded bg-muted px-2 py-1 text-xs">{shareUrl}</code>
            <Button size="sm" variant="outline" onClick={() => copy(shareUrl)}>
              <Copy className="size-3.5" /> Copy link
            </Button>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            <a className="inline-flex items-center gap-1 text-primary hover:underline" href={`/p/${newToken}`} target="_blank" rel="noreferrer">
              View public page <ExternalLink className="size-3" />
            </a>
            <a className="inline-flex items-center gap-1 text-primary hover:underline" href={`/verify/${newToken}`} target="_blank" rel="noreferrer">
              Verify evidence <ExternalLink className="size-3" />
            </a>
          </div>
        </div>
      )}

      {shareLinks.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Share links</p>
          <div className="space-y-2">
            {shareLinks.map((l) => {
              const revoked = !!l.revokedAt;
              return (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Version {l.version}</span>
                      <Badge variant={revoked ? "destructive" : "success"}>{revoked ? "Revoked" : "Active"}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Created {fmtDateTime(l.createdAt)}
                      {l.lastViewedAt ? ` · last viewed ${fmtDateTime(l.lastViewedAt)}` : ""}
                    </p>
                  </div>
                  {!revoked && (
                    <Button size="sm" variant="outline" disabled={isPending} onClick={() => handleRevoke(l.id)}>
                      <Trash2 className="size-3.5" /> Revoke
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            For security, the full share URL is only shown once, at creation time. Revoking a link immediately
            disables public access.
          </p>
        </div>
      )}
    </div>
  );
}
