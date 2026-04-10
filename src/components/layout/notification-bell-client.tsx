"use client";

import { AlertCircle, Bell, BellRing, CheckCircle2, IndianRupee, LogIn, Sparkles } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type NotificationBellClientProps = {
  alerts: string[];
};

export function NotificationBellClient({ alerts }: NotificationBellClientProps) {
  const count = alerts.length;

  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          "relative flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
        aria-label={count > 0 ? `${count} notification${count > 1 ? "s" : ""}` : "No notifications"}
      >
        {count > 0 ? (
          <BellRing className="h-[18px] w-[18px]" />
        ) : (
          <Bell className="h-[18px] w-[18px]" />
        )}
        {count > 0 && (
          <span className="absolute top-1 right-1 flex h-[14px] min-w-[14px] items-center justify-center rounded-full bg-red-500 px-[3px] text-[9px] font-bold leading-none text-white">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent side="bottom" align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          {count > 0 ? (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-600">
              {count} alert{count > 1 ? "s" : ""}
            </span>
          ) : (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-600">
              All clear
            </span>
          )}
        </div>

        <div className="flex flex-col gap-0.5 p-2">
          {count === 0 ? (
            <div className="flex items-center gap-3 rounded-md px-3 py-3 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              <p>All operations are stable.</p>
            </div>
          ) : (
            alerts.map((alert, index) => (
              <div
                key={index}
                className="flex items-start gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-accent"
              >
                <AlertIcon alert={alert} />
                <p className="leading-snug text-foreground">{alert}</p>
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function AlertIcon({ alert }: { alert: string }) {
  if (alert.toLowerCase().includes("cleaning")) {
    return <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />;
  }
  if (alert.toLowerCase().includes("arrival")) {
    return <LogIn className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />;
  }
  if (alert.toLowerCase().includes("dues")) {
    return <IndianRupee className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />;
  }
  return <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />;
}
