"use client";

export function ReceiptPrintToolbar({ receiptNumber, invoiceHref }: { receiptNumber: string; invoiceHref: string }) {
  return (
    <div
      className="no-print"
      style={{
        background: "#f4f4f4",
        padding: "12px 24px",
        display: "flex",
        gap: "12px",
        alignItems: "center",
        borderBottom: "1px solid #e5e5e5",
      }}
    >
      <button
        onClick={() => window.print()}
        style={{
          padding: "8px 20px",
          background: "#1a1a1a",
          color: "#fff",
          border: "none",
          borderRadius: "6px",
          cursor: "pointer",
          fontSize: "13px",
          fontWeight: 600,
        }}
      >
        Print / Save as PDF
      </button>
      <a
        href={invoiceHref}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          padding: "8px 16px",
          background: "transparent",
          color: "#555",
          border: "1px solid #ddd",
          borderRadius: "6px",
          cursor: "pointer",
          fontSize: "13px",
          textDecoration: "none",
        }}
      >
        View Full Invoice
      </a>
      <button
        onClick={() => window.close()}
        style={{
          padding: "8px 16px",
          background: "transparent",
          color: "#555",
          border: "1px solid #ddd",
          borderRadius: "6px",
          cursor: "pointer",
          fontSize: "13px",
        }}
      >
        Close
      </button>
      <span style={{ marginLeft: "auto", fontSize: "12px", color: "#888" }}>
        {receiptNumber}
      </span>
    </div>
  );
}
