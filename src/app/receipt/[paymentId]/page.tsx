import { notFound } from "next/navigation";
import { getPmsRepository } from "@/lib/pms";
import { formatInr, titleFromStatus } from "@/lib/pms/format";
import { ReceiptPrintToolbar } from "../print-toolbar";

export const dynamic = "force-dynamic";

function receiptNumber(paymentId: string): string {
  return `RCT-${paymentId.slice(0, 8).toUpperCase()}`;
}

function methodLabel(method: string): string {
  switch (method) {
    case "cash": return "Cash";
    case "card": return "Credit / Debit Card";
    case "upi": return "UPI";
    case "bank_transfer": return "Bank Transfer";
    default: return titleFromStatus(method);
  }
}

function nightsBetween(checkIn: string, checkOut: string): number {
  const a = new Date(`${checkIn}T00:00:00Z`).getTime();
  const b = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Math.max(1, Math.round((b - a) / 86_400_000));
}

export default async function ReceiptPage({ params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params;
  const repo = getPmsRepository();
  const data = await repo.getReceiptData(paymentId);
  if (!data) notFound();

  const { payment, folio, reservation, guest } = data;

  const rctNumber = receiptNumber(payment.id);

  const paidAt = new Date(payment.createdAt);
  const paidAtDateStr = paidAt.toLocaleDateString("en-IN", {
    day: "numeric", month: "long", year: "numeric",
  });
  const paidAtTimeStr = paidAt.toLocaleTimeString("en-IN", {
    hour: "2-digit", minute: "2-digit", hour12: true,
  });

  const checkInFmt = new Date(`${reservation.checkInDate}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
  const checkOutFmt = new Date(`${reservation.checkOutDate}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
  const nights = nightsBetween(reservation.checkInDate, reservation.checkOutDate);

  const balanceAfter = folio.balanceDue;
  const isFullySettled = balanceAfter <= 0;

  const css = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    .receipt-root { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #1a1a1a; background: #fff; }
    .page { max-width: 520px; margin: 0 auto; padding: 48px 40px; }
    .hotel-name { font-size: 18px; font-weight: 700; letter-spacing: -0.3px; }
    .hotel-meta { font-size: 11px; color: #666; margin-top: 3px; line-height: 1.6; }
    .divider { border: none; border-top: 1px solid #e5e5e5; margin: 20px 0; }
    .divider-dashed { border: none; border-top: 2px dashed #e0e0e0; margin: 20px 0; }
    .receipt-title { font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 2px; color: #666; text-align: center; margin-bottom: 4px; }
    .receipt-number { font-size: 11px; color: #999; text-align: center; }
    .amount-block { text-align: center; margin: 24px 0; }
    .amount-label { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-bottom: 6px; }
    .amount-value { font-size: 42px; font-weight: 700; letter-spacing: -1px; color: #16a34a; }
    .method-badge { display: inline-block; margin-top: 8px; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 999px; background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; }
    .detail-row { display: flex; justify-content: space-between; font-size: 13px; padding: 5px 0; }
    .detail-label { color: #666; }
    .detail-value { font-weight: 500; text-align: right; }
    .section-title { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #aaa; margin-bottom: 10px; }
    .balance-block { background: ${isFullySettled ? "#f0fdf4" : "#fef2f2"}; border: 1px solid ${isFullySettled ? "#bbf7d0" : "#fecaca"}; border-radius: 8px; padding: 12px 16px; margin-top: 20px; }
    .balance-row { display: flex; justify-content: space-between; font-size: 14px; }
    .balance-label { color: ${isFullySettled ? "#15803d" : "#991b1b"}; font-weight: 600; }
    .balance-value { font-weight: 700; color: ${isFullySettled ? "#15803d" : "#dc2626"}; }
    .footer { margin-top: 36px; font-size: 10px; color: #aaa; text-align: center; line-height: 1.8; }
    .ref-tag { font-family: monospace; font-size: 11px; color: #555; background: #f5f5f5; border: 1px solid #e5e5e5; border-radius: 4px; padding: 1px 6px; }
    @media print {
      body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .no-print { display: none !important; }
      .page { padding: 24px; }
    }
  `;

  return (
    <div className="receipt-root">
      <style dangerouslySetInnerHTML={{ __html: css }} />

      <ReceiptPrintToolbar receiptNumber={rctNumber} invoiceHref={`/invoice/${folio.id}`} />

      <div className="page">
        {/* Hotel header */}
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div className="hotel-name">Hotel Property</div>
          <div className="hotel-meta">
            GSTIN: [Add your GSTIN] · [Address, City]
          </div>
        </div>

        <hr className="divider" />

        {/* Receipt label */}
        <div className="receipt-title">Payment Receipt</div>
        <div className="receipt-number">{rctNumber}</div>

        {/* Big amount */}
        <div className="amount-block">
          <div className="amount-label">Amount Received</div>
          <div className="amount-value">{formatInr(payment.amount)}</div>
          <div>
            <span className="method-badge">{methodLabel(payment.method)}</span>
          </div>
          {payment.reference && (
            <div style={{ marginTop: 8, fontSize: 12, color: "#666" }}>
              Ref: <span className="ref-tag">{payment.reference}</span>
            </div>
          )}
        </div>

        <hr className="divider-dashed" />

        {/* Payment details */}
        <div>
          <div className="section-title">Payment Details</div>
          <div className="detail-row">
            <span className="detail-label">Date</span>
            <span className="detail-value">{paidAtDateStr}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Time</span>
            <span className="detail-value">{paidAtTimeStr}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Receipt No.</span>
            <span className="detail-value">{rctNumber}</span>
          </div>
        </div>

        <hr className="divider" />

        {/* Guest & stay */}
        <div>
          <div className="section-title">Guest & Stay</div>
          <div className="detail-row">
            <span className="detail-label">Guest</span>
            <span className="detail-value">{guest.fullName}</span>
          </div>
          {guest.phone && (
            <div className="detail-row">
              <span className="detail-label">Phone</span>
              <span className="detail-value">{guest.phone}</span>
            </div>
          )}
          <div className="detail-row">
            <span className="detail-label">Check-in</span>
            <span className="detail-value">{checkInFmt}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Check-out</span>
            <span className="detail-value">{checkOutFmt}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Nights</span>
            <span className="detail-value">{nights}</span>
          </div>
        </div>

        <hr className="divider" />

        {/* Folio summary */}
        <div>
          <div className="section-title">Account Summary</div>
          <div className="detail-row">
            <span className="detail-label">Total Bill</span>
            <span className="detail-value">{formatInr(folio.total)}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Total Paid (incl. this)</span>
            <span className="detail-value" style={{ color: "#16a34a" }}>{formatInr(folio.amountPaid)}</span>
          </div>
        </div>

        {/* Balance */}
        <div className="balance-block">
          <div className="balance-row">
            <span className="balance-label">{isFullySettled ? "Account Settled" : "Balance Remaining"}</span>
            <span className="balance-value">{isFullySettled ? "Nil" : formatInr(balanceAfter)}</span>
          </div>
        </div>

        <div className="footer">
          This receipt acknowledges the payment received as stated above.<br />
          For the full tax invoice, please request at the front desk.<br />
          Hotel Property · Thank you for staying with us.
        </div>
      </div>
    </div>
  );
}
