"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { CheckCircle2, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildPacketFromIncident, resolveIncident } from "@/lib/actions";

function isRedirect(err: unknown): boolean {
  return !!err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_REDIRECT");
}

export function IncidentActions({ incidentId, status }: { incidentId: string; status: string }) {
  const [isBuilding, startBuild] = useTransition();
  const [isResolving, startResolve] = useTransition();

  function handleBuildPacket() {
    startBuild(async () => {
      try {
        // On success this redirects to the new packet — redirect() throws a
        // NEXT_REDIRECT control-flow error that must be re-thrown, not caught.
        await buildPacketFromIncident(incidentId);
      } catch (err) {
        if (isRedirect(err)) throw err;
        toast.error("Couldn't build the appeal packet right now. Try again in a moment.");
      }
    });
  }

  function handleResolve() {
    startResolve(async () => {
      try {
        await resolveIncident(incidentId);
        toast.success("Incident marked as resolved");
      } catch {
        toast.error("Couldn't resolve the incident right now. Try again in a moment.");
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={handleBuildPacket} disabled={isBuilding}>
        {isBuilding ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}
        Build appeal packet
      </Button>
      {status === "open" && (
        <Button variant="outline" onClick={handleResolve} disabled={isResolving}>
          {isResolving ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
          Resolve incident
        </Button>
      )}
    </div>
  );
}
