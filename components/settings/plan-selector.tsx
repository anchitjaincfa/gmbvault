"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { changePlan } from "@/lib/actions";

const PLANS = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    tagline: "Protect one profile",
    features: ["1 profile", "Weekly snapshots", "30-day retention", "In-app alerts"],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$29",
    tagline: "For serious local businesses",
    features: ["5 profiles", "Daily snapshots", "1-year retention", "Email alerts", "Appeal packets + share links"],
    highlight: true,
  },
  {
    id: "agency",
    name: "Agency",
    price: "$99",
    tagline: "Manage clients at scale",
    features: ["Unlimited profiles", "Twice-daily snapshots", "Unlimited retention", "Team seats & roles", "API access"],
  },
];

export function PlanSelector({ current, canManage }: { current: string; canManage: boolean }) {
  const [pendingPlan, startTransition] = useTransition();

  function handleSwitch(planId: string) {
    startTransition(async () => {
      try {
        await changePlan(planId);
        toast.success(`Switched to the ${planId} plan`);
      } catch {
        toast.error("Couldn't change your plan right now. Try again in a moment.");
      }
    });
  }

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {PLANS.map((plan) => {
        const isCurrent = plan.id === current;
        return (
          <Card key={plan.id} className={plan.highlight ? "border-primary ring-1 ring-primary" : ""}>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                {isCurrent ? (
                  <Badge variant="success">Current plan</Badge>
                ) : plan.highlight ? (
                  <Badge>Most popular</Badge>
                ) : null}
              </div>
              <div>
                <span className="text-3xl font-bold">{plan.price}</span>
                <span className="text-muted-foreground">/mo</span>
              </div>
              <p className="text-sm text-muted-foreground">{plan.tagline}</p>
              <ul className="space-y-1.5 text-sm">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 shrink-0 text-[var(--success)]" /> {f}
                  </li>
                ))}
              </ul>
              {!isCurrent && canManage && (
                <Button
                  className="w-full"
                  variant={plan.highlight ? "default" : "outline"}
                  disabled={pendingPlan}
                  onClick={() => handleSwitch(plan.id)}
                >
                  {pendingPlan && <Loader2 className="size-4 animate-spin" />}
                  Switch to {plan.name}
                </Button>
              )}
              {!isCurrent && !canManage && (
                <p className="text-center text-xs text-muted-foreground">
                  Ask an owner or admin to change plans.
                </p>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
