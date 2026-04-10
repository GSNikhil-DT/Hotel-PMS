import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function StaffPage() {
  return (
    <AppShell title="Staff & Roles" description="Role-based controls for front desk and accounting actions.">
      <Card>
        <CardHeader>
          <CardTitle>Role Matrix</CardTitle>
          <CardDescription>
            Owner, Manager, Receptionist and Housekeeping role mapping will be connected next.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Neon-ready permission model is planned after core business flow stabilization.
        </CardContent>
      </Card>
    </AppShell>
  );
}
