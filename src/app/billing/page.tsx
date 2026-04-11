import { addFolioChargeAction, collectPaymentAction } from "@/app/actions/pms-actions";
import { BillingBoard, type BillingKpis } from "@/components/billing/billing-board";
import { AppShell } from "@/components/layout/app-shell";
import { getPmsRepository } from "@/lib/pms";

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const repo = getPmsRepository();
  const allFolios = await repo.listFolios();

  const today = new Date().toISOString().slice(0, 10);

  // Compute today's collections by payment method
  const collectedTodayByMethod = { cash: 0, card: 0, upi: 0, bank_transfer: 0 };
  for (const row of allFolios) {
    for (const p of row.payments) {
      if (p.createdAt.startsWith(today)) {
        const key = p.method as keyof typeof collectedTodayByMethod;
        if (key in collectedTodayByMethod) {
          collectedTodayByMethod[key] += p.amount;
        }
      }
    }
  }

  const collectedToday = Object.values(collectedTodayByMethod).reduce((s, v) => s + v, 0);
  const totalOutstanding = allFolios.reduce((s, r) => s + Math.max(r.folio.balanceDue, 0), 0);
  const activeAccounts = allFolios.filter(
    (r) => r.reservation.status === "confirmed" || r.reservation.status === "checked_in",
  ).length;

  const creditPendingRows = allFolios.filter(
    (r) => r.reservation.status === "checked_out" && r.folio.balanceDue > 0,
  );
  const creditPendingAmount = creditPendingRows.reduce((s, r) => s + r.folio.balanceDue, 0);

  const kpis: BillingKpis = {
    totalOutstanding,
    activeAccounts,
    collectedToday,
    collectedTodayByMethod,
    creditPendingAmount,
    creditPendingCount: creditPendingRows.length,
  };

  return (
    <AppShell
      title="Billing & Payments"
      description="Collect deposits, add charges, settle accounts, and track credit checkouts."
    >
      <BillingBoard
        folios={allFolios}
        kpis={kpis}
        collectPaymentAction={collectPaymentAction}
        addFolioChargeAction={addFolioChargeAction}
      />
    </AppShell>
  );
}
