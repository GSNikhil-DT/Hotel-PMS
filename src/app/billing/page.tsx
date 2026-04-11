import { addFolioChargeAction, collectPaymentAction } from "@/app/actions/pms-actions";
import { AddChargeSheet } from "@/components/forms/add-charge-sheet";
import { CollectPaymentSheet } from "@/components/forms/collect-payment-sheet";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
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
import type { FolioRow } from "@/lib/pms/types";
import { PrinterIcon } from "lucide-react";

export const dynamic = "force-dynamic";

function statusBadge(status: string) {
  switch (status) {
    case "confirmed":
      return <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700 text-[10px]">Pre-arrival</Badge>;
    case "checked_in":
      return <Badge variant="outline" className="border-blue-300 bg-blue-50 text-blue-700 text-[10px]">In-house</Badge>;
    case "checked_out":
      return <Badge variant="outline" className="border-slate-300 bg-slate-50 text-slate-600 text-[10px]">Checked Out</Badge>;
    default:
      return <Badge variant="outline" className="text-[10px]">{titleFromStatus(status)}</Badge>;
  }
}

function FolioCard({ row }: { row: FolioRow }) {
  const balance = row.folio.balanceDue;
  const isActive = row.reservation.status === "checked_in" || row.reservation.status === "confirmed";
  const isCreditCheckout = row.reservation.status === "checked_out" && balance > 0;

  return (
    <div className="rounded-lg border border-border/70 p-4 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-medium">{row.guest.fullName}</p>
            {statusBadge(row.reservation.status)}
            {isCreditCheckout && (
              <Badge variant="outline" className="border-orange-300 bg-orange-50 text-orange-700 text-[10px]">
                Credit Outstanding
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {row.reservation.checkInDate} → {row.reservation.checkOutDate}
            {row.guest.phone ? ` · ${row.guest.phone}` : ""}
          </p>
          {row.folio.creditNote && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1 mt-1">
              Credit note: {row.folio.creditNote}
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Balance Due</p>
          <p className={`text-lg font-semibold ${balance > 0 ? "text-destructive" : "text-emerald-700"}`}>
            {formatInr(balance)}
          </p>
        </div>
      </div>

      {/* Bill breakdown */}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="text-xs">Room</TableHead>
            <TableHead className="text-xs">GST</TableHead>
            {row.folio.chargesTotal > 0 && <TableHead className="text-xs">Extras</TableHead>}
            <TableHead className="text-xs">Total</TableHead>
            <TableHead className="text-xs">Paid</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell className="text-sm">{formatInr(row.folio.subtotal)}</TableCell>
            <TableCell className="text-sm">{formatInr(row.folio.taxTotal)}</TableCell>
            {row.folio.chargesTotal > 0 && (
              <TableCell className="text-sm">{formatInr(row.folio.chargesTotal)}</TableCell>
            )}
            <TableCell className="text-sm font-medium">{formatInr(row.folio.total)}</TableCell>
            <TableCell className="text-sm text-emerald-700">{formatInr(row.folio.amountPaid)}</TableCell>
          </TableRow>
        </TableBody>
      </Table>

      {/* Ad-hoc charges */}
      {row.charges.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Extra Charges</p>
          {row.charges.map((c) => (
            <div key={c.id} className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{c.description}</span>
              <span className="font-medium">{formatInr(c.amount)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Payment history */}
      {row.payments.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Payment History</p>
          {row.payments.map((p) => (
            <div key={p.id} className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {titleFromStatus(p.method)} ·{" "}
                {new Date(p.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
                })}
                {p.reference ? <span className="ml-1 font-mono text-[10px]">({p.reference})</span> : null}
              </span>
              <span className="text-emerald-700 font-medium">{formatInr(p.amount)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap gap-2 pt-1">
        {balance > 0 && (
          <CollectPaymentSheet
            folioId={row.folio.id}
            guestName={row.guest.fullName}
            maxAmount={balance}
            action={collectPaymentAction}
          />
        )}
        {isActive && (
          <AddChargeSheet
            folioId={row.folio.id}
            guestName={row.guest.fullName}
            action={addFolioChargeAction}
          />
        )}
        <a
          href={`/invoice/${row.folio.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium shadow-sm hover:bg-accent hover:text-accent-foreground transition-colors"
        >
          <PrinterIcon className="size-3" /> Invoice
        </a>
      </div>
    </div>
  );
}

function FolioGroup({
  title,
  description,
  rows,
}: {
  title: string;
  description: string;
  rows: FolioRow[];
}) {
  if (rows.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.map((row) => <FolioCard key={row.folio.id} row={row} />)}
      </CardContent>
    </Card>
  );
}

export default async function BillingPage() {
  const repo = getPmsRepository();
  const allFolios = await repo.listFolios();

  const preArrival = allFolios.filter((r) => r.reservation.status === "confirmed");
  const inHouse = allFolios.filter((r) => r.reservation.status === "checked_in");
  const outstanding = allFolios.filter(
    (r) => !["confirmed", "checked_in"].includes(r.reservation.status) && r.folio.balanceDue > 0,
  );

  const totalOutstanding = allFolios.reduce((sum, r) => sum + r.folio.balanceDue, 0);

  return (
    <AppShell
      title="Billing & Payments"
      description="Collect deposits, add charges, settle accounts, and track credit checkouts."
    >
      <div className="space-y-4">
        {totalOutstanding > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Total outstanding: <span className="font-semibold">{formatInr(totalOutstanding)}</span>
          </div>
        )}

        <FolioGroup
          title="Pre-arrival Deposits"
          description="Collect deposits and add charges for confirmed reservations before check-in."
          rows={preArrival}
        />

        <FolioGroup
          title="In-house Accounts"
          description="Active stays — collect payments or add extra charges."
          rows={inHouse}
        />

        {outstanding.length > 0 && (
          <FolioGroup
            title="Outstanding Balances"
            description="Credit checkouts and post-stay balances awaiting collection."
            rows={outstanding}
          />
        )}

        {allFolios.length === 0 && (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No folios found. Folios are created when reservations are made.
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
