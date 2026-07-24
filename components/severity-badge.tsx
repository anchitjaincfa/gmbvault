import { Badge, badgeVariants } from "@/components/ui/badge";
import { SEVERITY_LABELS } from "@/lib/format";
import type { VariantProps } from "class-variance-authority";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const SEVERITY_VARIANTS: Record<string, BadgeVariant> = {
  critical: "destructive",
  warning: "warning",
  info: "secondary",
};

export function SeverityBadge({ severity }: { severity: string }) {
  return (
    <Badge variant={SEVERITY_VARIANTS[severity] ?? "secondary"}>
      {SEVERITY_LABELS[severity] ?? severity}
    </Badge>
  );
}

const STATUS_CONFIG: Record<string, { variant: BadgeVariant; label: string }> = {
  active: { variant: "success", label: "Active" },
  suspended: { variant: "destructive", label: "Suspended" },
};

export function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? { variant: "secondary" as BadgeVariant, label: status };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
