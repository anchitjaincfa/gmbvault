"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { markAllAlertsRead } from "@/lib/actions";

export function AlertsActions({ hasUnread }: { hasUnread: boolean }) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      await markAllAlertsRead();
      toast("All alerts marked read");
    });
  }

  return (
    <Button variant="outline" size="sm" onClick={handleClick} disabled={!hasUnread || isPending}>
      <CheckCheck className="size-4" />
      {isPending ? "Marking..." : "Mark all read"}
    </Button>
  );
}
