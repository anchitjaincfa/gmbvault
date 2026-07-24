"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Camera, ChevronDown, Loader2, ShieldAlert, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { snapshotNow, simulateIncident } from "@/lib/actions";

export function ProfileActions({ profileId, status }: { profileId: string; status: string }) {
  const [isSnapshotting, startSnapshot] = useTransition();
  const [isSimulating, startSimulate] = useTransition();
  const pending = isSnapshotting || isSimulating;

  function handleSnapshot() {
    startSnapshot(async () => {
      try {
        await snapshotNow(profileId);
        toast.success("Snapshot captured");
      } catch {
        toast.error("Couldn't capture a snapshot right now. Try again in a moment.");
      }
    });
  }

  function handleSimulate(kind: "review_attack" | "suspension") {
    startSimulate(async () => {
      try {
        await simulateIncident(profileId, kind);
        toast.success(kind === "suspension" ? "Suspension simulated" : "Review-bomb attack simulated");
      } catch {
        toast.error("Couldn't simulate that incident right now. Try again in a moment.");
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant="outline" onClick={handleSnapshot} disabled={pending}>
        {isSnapshotting ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
        Snapshot now
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline" disabled={pending}>
            {isSimulating ? <Loader2 className="size-4 animate-spin" /> : <ShieldAlert className="size-4" />}
            Simulate incident
            <ChevronDown className="size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => handleSimulate("review_attack")} disabled={pending}>
            <Star className="size-4" /> Review-bomb attack
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => handleSimulate("suspension")}
            disabled={pending || status === "suspended"}
            variant="destructive"
          >
            <ShieldAlert className="size-4" /> Google suspension
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
