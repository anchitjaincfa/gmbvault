"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Bell, FileText, LayoutDashboard, Settings, ShieldAlert } from "lucide-react";
import { Logo } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/app/alerts", label: "Alerts", icon: Bell, badgeKey: "alerts" as const },
  { href: "/app/incidents", label: "Incidents", icon: ShieldAlert },
  { href: "/app/packets", label: "Appeal packets", icon: FileText },
  { href: "/app/runs", label: "Activity", icon: Activity },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function AppSidebar({ unreadAlerts, openIncidents }: { unreadAlerts: number; openIncidents: number }) {
  const pathname = usePathname();
  return (
    <aside className="hidden w-60 shrink-0 border-r bg-sidebar md:flex md:flex-col">
      <div className="flex h-16 items-center border-b px-5">
        <Link href="/app">
          <Logo />
        </Link>
      </div>
      <nav className="flex-1 space-y-1 p-3">
        {NAV.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          const badge =
            item.badgeKey === "alerts" && unreadAlerts > 0
              ? unreadAlerts
              : item.href === "/app/incidents" && openIncidents > 0
                ? openIncidents
                : null;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
              )}
            >
              <span className="flex items-center gap-3">
                <item.icon className="size-4" />
                {item.label}
              </span>
              {badge != null && (
                <Badge variant={item.href === "/app/incidents" ? "destructive" : "secondary"} className="h-5 min-w-5 justify-center px-1.5">
                  {badge}
                </Badge>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="border-t p-3 text-xs text-muted-foreground">
        <p>Demo workspace</p>
        <p className="mt-1">Simulated GBP data · not affiliated with Google</p>
      </div>
    </aside>
  );
}
