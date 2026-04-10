import Link from "next/link";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPmsRepository } from "@/lib/pms";
import { formatInr } from "@/lib/pms/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const repo = getPmsRepository();
  const snapshot = await repo.getDashboardSnapshot();

  return (
    <AppShell
      title="Dashboard"
      description="Live operations for occupancy, check-ins, dues, and room readiness."
    >
      <div className="space-y-4">
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Occupancy" value={`${snapshot.occupancyPercent}%`} />
          <MetricCard label="Check-ins Today" value={String(snapshot.checkInsToday)} />
          <MetricCard label="Check-outs Today" value={String(snapshot.checkOutsToday)} />
          <MetricCard label="Pending Dues" value={formatInr(snapshot.pendingDues)} />
        </section>

        <section className="grid gap-3 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Room Status</CardTitle>
              <CardDescription>Current operational room distribution.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {snapshot.roomStatusSummary.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-lg border border-border/60 p-3"
                >
                  <span className="text-sm font-medium">{item.label}</span>
                  <Badge variant="outline">{item.value}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Alerts</CardTitle>
              <CardDescription>Priority operations requiring immediate attention.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {snapshot.alerts.map((alert) => (
                <div key={alert} className="rounded-lg border border-border/60 p-3 text-sm">
                  {alert}
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Jump directly into critical business flow steps.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <QuickLink href="/reservations" label="New Reservation" />
            <QuickLink href="/front-desk" label="Start Check-in" />
            <QuickLink href="/billing" label="Collect Payment" />
            <QuickLink href="/housekeeping" label="Manage Cleaning" />
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader className="space-y-1 pb-2">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}

function QuickLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="rounded-md border border-border/60 bg-muted/20 px-3 py-2.5 text-sm font-medium transition-colors hover:bg-muted/40"
    >
      {label}
    </Link>
  );
}
