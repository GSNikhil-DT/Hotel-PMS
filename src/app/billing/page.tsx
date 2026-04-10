import { collectPaymentAction } from "@/app/actions/pms-actions";
import { CollectPaymentSheet } from "@/components/forms/collect-payment-sheet";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getPmsRepository } from "@/lib/pms";
import { formatInr, titleFromStatus } from "@/lib/pms/format";

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const repo = getPmsRepository();
  const folios = await repo.listFolios();

  return (
    <AppShell
      title="Billing & Payments"
      description="View folios and collect payments to close guest balances."
    >
      <Card>
        <CardHeader>
          <CardTitle>Open Folios</CardTitle>
          <CardDescription>Payment-ready folios generated from active stays.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {folios.map((row) => (
            <div key={row.folio.id} className="rounded-lg border border-border/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{row.guest.fullName}</p>
                  <p className="text-xs text-muted-foreground">
                    Reservation {row.reservation.id} - {titleFromStatus(row.reservation.status)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Balance Due</p>
                  <p className="text-lg font-semibold">{formatInr(row.folio.balanceDue)}</p>
                </div>
              </div>

              <Table className="mt-4">
                <TableHeader>
                  <TableRow>
                    <TableHead>Subtotal</TableHead>
                    <TableHead>Tax</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Paid</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell>{formatInr(row.folio.subtotal)}</TableCell>
                    <TableCell>{formatInr(row.folio.taxTotal)}</TableCell>
                    <TableCell>{formatInr(row.folio.total)}</TableCell>
                    <TableCell>{formatInr(row.folio.amountPaid)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              <div className="mt-4">
                <CollectPaymentSheet
                  folioId={row.folio.id}
                  guestName={row.guest.fullName}
                  maxAmount={row.folio.balanceDue}
                  action={collectPaymentAction}
                />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </AppShell>
  );
}
