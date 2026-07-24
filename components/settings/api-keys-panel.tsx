"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Copy, KeyRound, Loader2, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createApiKey, revokeApiKey } from "@/lib/actions";
import { fmtDateTime, fmtRelative } from "@/lib/format";

interface ApiKeyRow {
  id: string;
  label: string;
  prefix: string;
  createdAt: string | Date;
  lastUsedAt: string | Date | null;
  revokedAt: string | Date | null;
}

export function ApiKeysPanel({ keys, canManage }: { keys: ApiKeyRow[]; canManage: boolean }) {
  const [label, setLabel] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isCreating, startCreate] = useTransition();
  const [revokingId, startRevoke] = useTransition();

  function handleCreate() {
    startCreate(async () => {
      try {
        const res = await createApiKey(label.trim() || "API key");
        setNewKey(res.key);
        setLabel("");
      } catch {
        toast.error("Couldn't create an API key right now. Try again in a moment.");
      }
    });
  }

  function handleCopy() {
    if (!newKey) return;
    navigator.clipboard?.writeText(newKey).then(() => {
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function handleRevoke(id: string) {
    startRevoke(async () => {
      try {
        await revokeApiKey(id);
        toast.success("API key revoked");
      } catch {
        toast.error("Couldn't revoke that key right now. Try again in a moment.");
      }
    });
  }

  return (
    <div className="space-y-6">
      {canManage ? (
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1 space-y-2">
            <Label htmlFor="apiKeyLabel">New key label</Label>
            <Input
              id="apiKeyLabel"
              placeholder="e.g. Reporting script"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>
          <Button onClick={handleCreate} disabled={isCreating}>
            {isCreating ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            Create API key
          </Button>
        </div>
      ) : (
        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          You have view-only access. Ask an owner or admin to manage API keys.
        </p>
      )}

      {keys.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-12 text-center">
          <KeyRound className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No API keys yet.</p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Label</TableHead>
              <TableHead>Key</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Last used</TableHead>
              <TableHead>Status</TableHead>
              {canManage && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {keys.map((k) => {
              const revoked = !!k.revokedAt;
              return (
                <TableRow key={k.id} className={revoked ? "opacity-50" : ""}>
                  <TableCell className="font-medium">{k.label}</TableCell>
                  <TableCell className="font-mono text-xs">{k.prefix}…</TableCell>
                  <TableCell className="text-muted-foreground">{fmtDateTime(k.createdAt)}</TableCell>
                  <TableCell className="text-muted-foreground">{fmtRelative(k.lastUsedAt)}</TableCell>
                  <TableCell>
                    {revoked ? (
                      <Badge variant="secondary">Revoked</Badge>
                    ) : (
                      <Badge variant="success">Active</Badge>
                    )}
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      {!revoked && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={revokingId}
                          onClick={() => handleRevoke(k.id)}
                        >
                          {revokingId ? <Loader2 className="size-3.5 animate-spin" /> : null}
                          Revoke
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <Dialog open={!!newKey} onOpenChange={(open) => !open && setNewKey(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>API key created</DialogTitle>
            <DialogDescription>
              Copy this key now — you won&apos;t be able to see it again.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-md border bg-muted p-3">
            <code className="flex-1 overflow-x-auto whitespace-nowrap font-mono text-xs">{newKey}</code>
            <Button size="sm" variant="outline" onClick={handleCopy}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </Button>
          </div>
          <p className="text-xs text-destructive">
            For security, this is the only time the full key is shown. Store it somewhere safe.
          </p>
          <DialogFooter>
            <Button onClick={() => setNewKey(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
