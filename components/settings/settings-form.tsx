"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateOrgSettings } from "@/lib/actions";

const SCHEDULE_OPTIONS = [
  { value: "hourly", label: "Hourly" },
  { value: "daily", label: "Daily" },
  { value: "twice-daily", label: "Twice daily" },
  { value: "weekly", label: "Weekly" },
];

const DELIVERY_OPTIONS = [
  { value: "outbox", label: "Outbox (demo — recorded in-app only)" },
  { value: "resend", label: "Resend (live email)" },
];

export function SettingsForm({
  timezone,
  schedulePreset,
  defaultRetentionDays,
  emailDeliveryMode,
  canManage,
}: {
  timezone: string;
  schedulePreset: string;
  defaultRetentionDays: number;
  emailDeliveryMode: string;
  canManage: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        await updateOrgSettings(formData);
        toast.success("Settings saved");
      } catch {
        toast.error("Couldn't save settings. Try again in a moment.");
      }
    });
  }

  return (
    <form action={handleSubmit} className="space-y-5">
      {!canManage && (
        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          You have view-only access. Ask an owner or admin to change these settings.
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="timezone">Timezone</Label>
          <Input
            id="timezone"
            name="timezone"
            defaultValue={timezone}
            placeholder="America/New_York"
            readOnly={!canManage}
            disabled={!canManage}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="schedulePreset">Snapshot schedule</Label>
          <Select name="schedulePreset" defaultValue={schedulePreset} disabled={!canManage}>
            <SelectTrigger id="schedulePreset" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SCHEDULE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="defaultRetentionDays">Default retention (days)</Label>
          <Input
            id="defaultRetentionDays"
            name="defaultRetentionDays"
            type="number"
            min={1}
            defaultValue={defaultRetentionDays}
            readOnly={!canManage}
            disabled={!canManage}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="emailDeliveryMode">Email delivery mode</Label>
          <Select name="emailDeliveryMode" defaultValue={emailDeliveryMode} disabled={!canManage}>
            <SelectTrigger id="emailDeliveryMode" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DELIVERY_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {canManage && (
        <Button type="submit" disabled={isPending}>
          {isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          Save changes
        </Button>
      )}
    </form>
  );
}
