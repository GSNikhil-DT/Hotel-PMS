"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  BedDouble,
  BriefcaseBusiness,
  Building2,
  CalendarCheck2,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";

import type { ModuleKey } from "@/lib/pms";
import { moduleList } from "@/lib/pms-data";
import { cn } from "@/lib/utils";

const moduleIcons: Record<ModuleKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  reservations: CalendarCheck2,
  "front-desk": BriefcaseBusiness,
  rooms: BedDouble,
  housekeeping: Sparkles,
  billing: CreditCard,
  guests: Users,
  reports: ClipboardList,
  staff: Building2,
  settings: Settings,
};

export function AppSideNav() {
  const pathname = usePathname();

  return (
    <aside className="h-full w-full border-r border-border/70 bg-card/70 p-4">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Hotel PMS</p>
        <h1 className="mt-2 text-2xl font-semibold text-foreground">Ops Console</h1>
      </div>

      <nav className="space-y-1">
        {moduleList.map((moduleItem) => {
          const isActive = pathname === moduleItem.href;
          const Icon = moduleIcons[moduleItem.key];

          return (
            <Link
              key={moduleItem.key}
              href={moduleItem.href}
              className={cn(
                "flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{moduleItem.name}</span>
              </span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
