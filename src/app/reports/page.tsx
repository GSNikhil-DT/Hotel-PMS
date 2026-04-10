import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPmsRepository } from "@/lib/pms";
import { formatInr } from "@/lib/pms/format";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const snapshot = await getPmsRepository().getDashboardSnapshot();

  return (
    <AppShell title="Reports" description="Quick business intelligence for daily operations.">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Occupancy" value={`${snapshot.occupancyPercent}%`} />
        <Metric label="Check-ins" value={String(snapshot.checkInsToday)} />
        <Metric label="Check-outs" value={String(snapshot.checkOutsToday)} />
        <Metric label="Outstanding" value={formatInr(snapshot.pendingDues)} />
      </div>
    </AppShell>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl">{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">Auto-updated from live operations.</CardContent>
    </Card>
  );
}
