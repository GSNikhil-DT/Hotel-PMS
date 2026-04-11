import { notFound } from "next/navigation";
import { getPmsRepository } from "@/lib/pms";
import { formatInr, titleFromStatus } from "@/lib/pms/format";
import { InvoicePrintToolbar } from "../print-toolbar";

export const dynamic = "force-dynamic";

const CGST_RATE = 0.06;
const SGST_RATE = 0.06;

function nightsBetween(checkIn: string, checkOut: string): number {
  const a = new Date(`${checkIn}T00:00:00Z`).getTime();
  const b = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Math.max(1, Math.round((b - a) / 86_400_000));
}

function invoiceNumber(folioId: string): string {
  return `INV-${folioId.slice(0, 8).toUpperCase()}`;
}

export default async function InvoicePage({ params }: { params: Promise<{ folioId: string }> }) {
  const { folioId } = await params;
  const repo = getPmsRepository();
  const data = await repo.getInvoiceData(folioId);
  if (!data) notFound();

  const { folio, reservation, guest, payments, charges } = data;
  const nights = nightsBetween(reservation.checkInDate, reservation.checkOutDate);

  const roomSubtotal = folio.subtotal;
  const chargesSubtotal = folio.chargesTotal;
  // GST applies to room charges + ad-hoc charges
  const taxableAmount = roomSubtotal + chargesSubtotal;
  const cgst = Math.round(taxableAmount * CGST_RATE);
  const sgst = Math.round(taxableAmount * SGST_RATE);
  const grandTotal = taxableAmount + cgst + sgst;
  const balanceDue = folio.balanceDue;

  const today = new Date().toLocaleDateString("en-IN", {
    day: "numeric", month: "long", year: "numeric",
  });

  const checkInFmt = new Date(`${reservation.checkInDate}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
  const checkOutFmt = new Date(`${reservation.checkOutDate}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });

  const invNumber = invoiceNumber(folio.id);

  const css = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    .invoice-root { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #1a1a1a; background: #fff; }
    .page { max-width: 800px; margin: 0 auto; padding: 48px 40px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 40px; }
    .hotel-name { font-size: 22px; font-weight: 700; letter-spacing: -0.3px; }
    .hotel-meta { font-size: 12px; color: #555; margin-top: 4px; line-height: 1.6; }
    .invoice-label { text-align: right; }
    .invoice-label h1 { font-size: 28px; font-weight: 300; letter-spacing: 2px; text-transform: uppercase; color: #333; }
    .invoice-label p { font-size: 12px; color: #666; margin-top: 4px; }
    .divider { border: none; border-top: 1px solid #e5e5e5; margin: 24px 0; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 32px; }
    .meta-block h3 { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-bottom: 8px; }
    .meta-block p { font-size: 13px; line-height: 1.6; }
    .meta-block p.name { font-weight: 600; font-size: 15px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    thead th { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.8px; color: #888; border-bottom: 1px solid #e5e5e5; padding: 8px 0; text-align: left; }
    thead th.right { text-align: right; }
    tbody td { font-size: 13px; padding: 10px 0; border-bottom: 1px solid #f0f0f0; vertical-align: top; }
    tbody td.right { text-align: right; }
    tbody td.muted { color: #666; font-size: 12px; }
    .totals { margin-left: auto; width: 300px; }
    .totals-row { display: flex; justify-content: space-between; font-size: 13px; padding: 5px 0; }
    .totals-row.bold { font-weight: 600; font-size: 15px; border-top: 1px solid #e5e5e5; margin-top: 6px; padding-top: 10px; }
    .totals-row.paid { color: #16a34a; }
    .totals-row.balance { color: ${balanceDue > 0 ? "#dc2626" : "#16a34a"}; font-weight: 700; font-size: 16px; border-top: 2px solid #1a1a1a; margin-top: 4px; padding-top: 8px; }
    .payments-section { margin-top: 32px; }
    .payments-section h3 { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-bottom: 12px; }
    .payment-row { display: flex; justify-content: space-between; font-size: 12px; color: #555; padding: 4px 0; }
    .payment-row .ref { font-family: monospace; font-size: 11px; color: #888; }
    .footer { margin-top: 48px; padding-top: 24px; border-top: 1px solid #e5e5e5; font-size: 11px; color: #888; text-align: center; line-height: 1.8; }
    .status-badge { display: inline-block; font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; padding: 2px 8px; border-radius: 999px; background: ${balanceDue > 0 ? "#fef2f2" : "#f0fdf4"}; color: ${balanceDue > 0 ? "#dc2626" : "#16a34a"}; border: 1px solid ${balanceDue > 0 ? "#fecaca" : "#bbf7d0"}; }
    @media print {
      body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .no-print { display: none !important; }
      .page { padding: 24px; }
    }
  `;

  return (
    <div className="invoice-root">
      <style dangerouslySetInnerHTML={{ __html: css }} />

      <InvoicePrintToolbar invoiceNumber={invNumber} today={today} />

      <div className="page">
        {/* Header */}
        <div className="header">
          <div>
            <div className="hotel-name">Hotel Property</div>
            <div className="hotel-meta">
              Tax Invoice · GSTIN: [Add your GSTIN]<br />
              [Address Line 1, City, State — PIN]
            </div>
          </div>
          <div className="invoice-label">
            <h1>Invoice</h1>
            <p>{invNumber}</p>
            <p style={{ marginTop: 4 }}>{today}</p>
            <p style={{ marginTop: 8 }}>
              <span className="status-badge">{balanceDue > 0 ? "Balance Due" : "Settled"}</span>
            </p>
          </div>
        </div>

        <hr className="divider" />

        {/* Meta */}
        <div className="meta-grid">
          <div className="meta-block">
            <h3>Billed To</h3>
            <p className="name">{guest.fullName}</p>
            {guest.phone && <p>{guest.phone}</p>}
            {guest.email && <p>{guest.email}</p>}
            {guest.idType && guest.idNumber && (
              <p style={{ color: "#666", fontSize: 12, marginTop: 4 }}>
                {guest.idType.toUpperCase()}: {guest.idNumber}
              </p>
            )}
          </div>
          <div className="meta-block">
            <h3>Stay Details</h3>
            <p><strong>{checkInFmt}</strong> → <strong>{checkOutFmt}</strong></p>
            <p style={{ color: "#666", fontSize: 12, marginTop: 4 }}>
              {nights} night{nights !== 1 ? "s" : ""} · {reservation.adults} adult{reservation.adults !== 1 ? "s" : ""}
              {reservation.children > 0 ? `, ${reservation.children} child${reservation.children !== 1 ? "ren" : ""}` : ""}
            </p>
            <p style={{ color: "#666", fontSize: 12, marginTop: 2 }}>
              Source: {titleFromStatus(reservation.source)}
            </p>
          </div>
        </div>

        {/* Charges table */}
        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th className="right">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                Room charges
                <div className="muted">
                  ₹{(roomSubtotal / nights).toLocaleString("en-IN")}/night × {nights} night{nights !== 1 ? "s" : ""}
                </div>
              </td>
              <td className="right">{formatInr(roomSubtotal)}</td>
            </tr>
            {charges.map((c) => (
              <tr key={c.id}>
                <td>{c.description}</td>
                <td className="right">{formatInr(c.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="totals">
          <div className="totals-row">
            <span>Room charges</span>
            <span>{formatInr(roomSubtotal)}</span>
          </div>
          {chargesSubtotal > 0 && (
            <div className="totals-row">
              <span>Additional charges</span>
              <span>{formatInr(chargesSubtotal)}</span>
            </div>
          )}
          <div className="totals-row">
            <span>Taxable amount</span>
            <span>{formatInr(taxableAmount)}</span>
          </div>
          <div className="totals-row">
            <span>CGST @ 6%</span>
            <span>{formatInr(cgst)}</span>
          </div>
          <div className="totals-row">
            <span>SGST @ 6%</span>
            <span>{formatInr(sgst)}</span>
          </div>
          <div className="totals-row bold">
            <span>Grand Total</span>
            <span>{formatInr(grandTotal)}</span>
          </div>
          {folio.amountPaid > 0 && (
            <div className="totals-row paid">
              <span>Amount Paid</span>
              <span>− {formatInr(folio.amountPaid)}</span>
            </div>
          )}
          <div className="totals-row balance">
            <span>Balance Due</span>
            <span>{formatInr(balanceDue)}</span>
          </div>
        </div>

        {/* Payment history */}
        {payments.length > 0 && (
          <div className="payments-section">
            <h3>Payments Received</h3>
            {payments.map((p) => (
              <div key={p.id} className="payment-row">
                <span>
                  {titleFromStatus(p.method)} ·{" "}
                  {new Date(p.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric", month: "short", year: "numeric",
                  })}
                  {p.reference && <span className="ref"> · {p.reference}</span>}
                </span>
                <span style={{ color: "#16a34a", fontWeight: 600 }}>{formatInr(p.amount)}</span>
              </div>
            ))}
          </div>
        )}

        {folio.creditNote && (
          <div style={{ marginTop: 24, padding: "12px 16px", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, fontSize: 12, color: "#92400e" }}>
            <strong>Credit note:</strong> {folio.creditNote}
          </div>
        )}

        <div className="footer">
          This is a computer-generated invoice and does not require a physical signature.<br />
          Subject to jurisdiction. GST charged as applicable under the CGST/SGST Act.
        </div>
      </div>
    </div>
  );
}
