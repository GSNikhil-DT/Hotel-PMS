import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettingsPage() {
  return (
    <AppShell title="Settings" description="Property and billing configuration baseline.">
      <Card>
        <CardHeader>
          <CardTitle>Property Setup</CardTitle>
          <CardDescription>
            Tax, invoice, and policy configurations will be expanded after E2E flow lock.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Architecture is already aligned for Neon-backed settings persistence.
        </CardContent>
      </Card>
    </AppShell>
  );
}
