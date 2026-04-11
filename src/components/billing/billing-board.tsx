"use client";

import { useState } from "react";
import {
  AlertCircleIcon,
  BanknoteIcon,
  BuildingIcon,
  CheckCircle2Icon,
  CreditCardIcon,
  FileTextIcon,
  PrinterIcon,
  ReceiptIcon,
  SearchIcon,
  SmartphoneIcon,
  TrendingUpIcon,
  UsersIcon,
  XCircleIcon,
} from "lucide-react";

import { AddChargeSheet } from "@/components/forms/add-charge-sheet";
import { CollectPaymentSheet } from "@/components/forms/collect-payment-sheet";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatInr, titleFromStatus } from "@/lib/pms/format";
import type { FolioRow } from "@/lib/pms/types";
import { cn } from "@/lib/utils";

// ── Types ─────────────────────────────────────────────────────────────────

export type BillingKpis = {
  totalOutstanding: number;
  activeAccounts: number;
  collectedToday: number;
  collectedTodayByMethod: {
    cash: number;
    card: number;
    upi: number;
    bank_transfer: number;
  };
  creditPendingAmount: number;
  creditPendingCount: number;
};

type BillingBoardProps = {
  folios: FolioRow[];
  kpis: BillingKpis;
  collectPaymentAction: (formData: FormData) => void | Promise<void>;
  addFolioChargeAction: (formData: FormData) => void | Promise<void>;
};

// ── Micro helpers ─────────────────────────────────────────────────────────

function guestInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function statusConfig(status: string): { label: string; className: string } {
  switch (status) {
    case "confirmed":
      return { label: "Pre-arrival", className: "border-amber-500 bg-amber-500 text-white" };
    case "checked_in":
      return { label: "In-house", className: "border-blue-600 bg-blue-600 text-white" };
    case "checked_out":
      return { label: "Checked Out", className: "border-slate-500 bg-slate-500 text-white" };
    case "no_show":
      return { label: "No Show", className: "border-red-600 bg-red-600 text-white" };
    default:
      return { label: titleFromStatus(status), className: "border-border" };
  }
}

function methodLabel(method: string): string {
  switch (method) {
    case "cash": return "Cash";
    case "card": return "Card";
    case "upi": return "UPI";
    case "bank_transfer": return "Bank Transfer";
    default: return titleFromStatus(method);
  }
}

function PaymentMethodIcon({ method, className }: { method: string; className?: string }) {
  const cls = cn("size-3 flex-shrink-0", className);
  switch (method) {
    case "cash": return <BanknoteIcon className={cls} />;
    case "card": return <CreditCardIcon className={cls} />;
    case "upi": return <SmartphoneIcon className={cls} />;
    case "bank_transfer": return <BuildingIcon className={cls} />;
    default: return null;
  }
}

// ── Sidebar KPI tile ──────────────────────────────────────────────────────

type KpiAccent = "red" | "green" | "blue" | "amber";

const kpiValueCls: Record<KpiAccent, string> = {
  red:   "text-red-600",
  green: "text-emerald-600",
  blue:  "text-blue-600",
  amber: "text-amber-600",
};

const kpiIconCls: Record<KpiAccent, string> = {
  red:   "bg-red-600   text-white",
  green: "bg-emerald-600 text-white",
  blue:  "bg-blue-600  text-white",
  amber: "bg-amber-500 text-white",
};

function KpiTile({
  label,
  value,
  sub,
  icon,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  accent?: KpiAccent;
}) {
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2.5 flex items-center gap-3">
      <div className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg",
        accent ? kpiIconCls[accent] : "bg-slate-600 text-white",
      )}>
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] uppercase tracking-wide font-semibold text-muted-foreground truncate leading-none mb-1">
          {label}
        </p>
        <p className={cn(
          "text-[15px] font-bold leading-tight tabular-nums",
          accent ? kpiValueCls[accent] : "text-foreground",
        )}>
          {value}
        </p>
        {sub && (
          <p className="text-[10px] text-muted-foreground mt-0.5 truncate leading-snug">{sub}</p>
        )}
      </div>
    </div>
  );
}

// ── Folio card ────────────────────────────────────────────────────────────

const METHOD_DOT: Record<string, string> = {
  cash: "bg-green-500",
  upi: "bg-purple-500",
  card: "bg-blue-500",
  bank_transfer: "bg-amber-500",
};

function FolioItem({
  row,
  collectPaymentAction,
  addFolioChargeAction,
}: {
  row: FolioRow;
  collectPaymentAction: (formData: FormData) => void | Promise<void>;
  addFolioChargeAction: (formData: FormData) => void | Promise<void>;
}) {
  const { folio, reservation, guest, payments } = row;
  const balance = folio.balanceDue;
  const isActive = reservation.status === "confirmed" || reservation.status === "checked_in";
  const isSettled = balance <= 0;
  const isCreditOut = reservation.status === "checked_out" && balance > 0;

  const nights = Math.max(
    1,
    Math.round(
      (new Date(reservation.checkOutDate).getTime() - new Date(reservation.checkInDate).getTime()) /
        86_400_000,
    ),
  );

  const percentPaid = folio.total > 0
    ? Math.min(100, Math.round((folio.amountPaid / folio.total) * 100))
    : 100;

  const barCls = percentPaid === 100 ? "bg-emerald-500" : percentPaid >= 50 ? "bg-blue-400" : "bg-amber-400";

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm hover:shadow-md transition-shadow">
      {/* Card body */}
      <div className="py-3 px-3 flex flex-col gap-2.5">

        {/* ── Header: avatar + name/meta + balance ── */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-full bg-slate-800 ring-2 ring-slate-700/30 text-white text-[11px] font-bold flex items-center justify-center shrink-0 select-none">
              {guestInitials(guest.fullName)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1 flex-wrap">
                <span className="font-semibold text-[13px] leading-snug truncate">{guest.fullName}</span>
                {guest.isVip && <span className="text-yellow-500 text-xs shrink-0">★</span>}
                {isCreditOut && (
                  <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 border-orange-300 text-orange-600 font-medium">
                    Credit
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                {reservation.checkInDate} → {reservation.checkOutDate}
                {" · "}{nights}n
                {reservation.source ? ` · ${reservation.source}` : ""}
                {guest.phone ? ` · ${guest.phone}` : ""}
              </p>
            </div>
          </div>
          <div className="shrink-0 text-right">
            {isSettled ? (
              <CheckCircle2Icon className="size-5 text-emerald-500 mt-0.5" />
            ) : (
              <span className="text-base font-extrabold tabular-nums text-red-600">{formatInr(balance)}</span>
            )}
          </div>
        </div>

        {/* ── Progress bar ── */}
        <div>
          <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
            <span>Paid {formatInr(folio.amountPaid)}</span>
            <span className="tabular-nums font-medium">{percentPaid}%</span>
            {balance > 0 && <span>Rem. {formatInr(balance)}</span>}
          </div>
          <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
            <div
              className={cn("h-full rounded-full transition-all duration-500", barCls)}
              style={{ width: `${percentPaid}%` }}
            />
          </div>
        </div>

        {/* ── Bill breakdown strip ── */}
        <div className="rounded-lg bg-muted/30 px-2.5 py-1.5 text-[11px] text-muted-foreground flex flex-wrap gap-x-2 gap-y-0.5">
          <span>Room <span className="font-medium text-foreground tabular-nums">{formatInr(folio.subtotal)}</span></span>
          {folio.taxTotal > 0 && (
            <span>+ GST <span className="font-medium text-foreground tabular-nums">{formatInr(folio.taxTotal)}</span></span>
          )}
          {folio.chargesTotal > 0 && (
            <span>+ Extras <span className="font-medium text-foreground tabular-nums">{formatInr(folio.chargesTotal)}</span></span>
          )}
          <span className="ml-auto font-semibold text-foreground tabular-nums">= {formatInr(folio.total)}</span>
        </div>

        {/* ── Payment timeline ── */}
        {payments.length > 0 && (
          <div className="flex flex-col gap-1">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center gap-1.5 text-[11px]">
                <span className={cn("size-1.5 rounded-full shrink-0", METHOD_DOT[p.method] ?? "bg-muted-foreground")} />
                <span className="text-muted-foreground">{methodLabel(p.method)}</span>
                {p.reference && <span className="text-muted-foreground/50">· {p.reference}</span>}
                <span className="text-muted-foreground/50 ml-0.5">
                  {new Date(p.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                </span>
                <span className="ml-auto font-medium text-foreground tabular-nums">{formatInr(p.amount)}</span>
                <a
                  href={`/receipt/${p.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Payment receipt"
                  className="shrink-0 text-muted-foreground/40 hover:text-muted-foreground transition-colors"
                >
                  <ReceiptIcon className="size-3" />
                </a>
              </div>
            ))}
          </div>
        )}

        {/* ── Credit note ── */}
        {folio.creditNote && (
          <p className="text-[11px] text-amber-700 italic">{folio.creditNote}</p>
        )}

        {/* ── Actions ── */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
          {balance > 0 && (
            <CollectPaymentSheet folioId={folio.id} guestName={guest.fullName} maxAmount={balance} action={collectPaymentAction} />
          )}
          {isActive && (
            <AddChargeSheet folioId={folio.id} guestName={guest.fullName} action={addFolioChargeAction} />
          )}
          <a
            href={`/invoice/${folio.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex items-center justify-center size-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title="Invoice"
          >
            <PrinterIcon className="size-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}

// ── Stage columns ─────────────────────────────────────────────────────────

type ColDef = {
  id: string;
  title: string;
  accentCls: string;   // border-b color
  countCls: string;    // pill color
  rows: FolioRow[];
  emptyText: string;
};

function KanbanBoard({
  folios,
  collectPaymentAction,
  addFolioChargeAction,
}: {
  folios: FolioRow[];
  collectPaymentAction: (formData: FormData) => void | Promise<void>;
  addFolioChargeAction: (formData: FormData) => void | Promise<void>;
}) {
  const columns: ColDef[] = [
    {
      id: "pre-arrival",
      title: "Pre-arrival",
      accentCls: "border-amber-400",
      countCls: "bg-amber-500 text-white",
      rows: folios.filter((r) => r.reservation.status === "confirmed"),
      emptyText: "No arriving reservations",
    },
    {
      id: "in-house",
      title: "In-house",
      accentCls: "border-blue-500",
      countCls: "bg-blue-600 text-white",
      rows: folios.filter((r) => r.reservation.status === "checked_in"),
      emptyText: "No guests checked in",
    },
    {
      id: "outstanding",
      title: "Outstanding",
      accentCls: "border-orange-500",
      countCls: "bg-orange-600 text-white",
      rows: folios.filter((r) => r.reservation.status === "checked_out" && r.folio.balanceDue > 0),
      emptyText: "No outstanding balances",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-3">
      {columns.map((col) => {
        const colDue = col.rows.reduce((s, r) => s + Math.max(r.folio.balanceDue, 0), 0);
        return (
          <div key={col.id} className="flex flex-col min-w-0">

            {/* ── Column header ── */}
            <div className={cn("flex items-center justify-between pb-3 border-b-2 mb-1", col.accentCls)}>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight">{col.title}</span>
                <span className={cn("text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-full", col.countCls)}>
                  {col.rows.length}
                </span>
              </div>
              {colDue > 0 && (
                <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                  {formatInr(colDue)}
                </span>
              )}
            </div>

            {/* ── Rows ── */}
            {col.rows.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">{col.emptyText}</p>
            ) : (
              <div className="flex flex-col gap-3 pt-3">
                {col.rows.map((row) => (
                  <FolioItem
                    key={row.folio.id}
                    row={row}
                    collectPaymentAction={collectPaymentAction}
                    addFolioChargeAction={addFolioChargeAction}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Today's Collections (detailed sidebar block) ─────────────────────────

const METHOD_META = [
  { key: "cash"          as const, label: "Cash",          dot: "bg-green-500",  bar: "bg-green-400",  color: "text-green-700"  },
  { key: "upi"           as const, label: "UPI",           dot: "bg-purple-500", bar: "bg-purple-400", color: "text-purple-700" },
  { key: "card"          as const, label: "Card",          dot: "bg-blue-500",   bar: "bg-blue-400",   color: "text-blue-700"   },
  { key: "bank_transfer" as const, label: "Bank Transfer", dot: "bg-amber-500",  bar: "bg-amber-400",  color: "text-amber-700"  },
];

function CollectedTodayBlock({ kpis }: { kpis: BillingKpis }) {
  const total = kpis.collectedToday;
  const dateStr = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="rounded-xl border border-border bg-card px-3.5 py-3.5 flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-lg bg-emerald-600 text-white shrink-0">
            <TrendingUpIcon className="size-3.5" />
          </div>
          <p className="text-xs font-semibold text-foreground">Today&apos;s Collections</p>
        </div>
        <span className="text-[10px] text-muted-foreground/70">{dateStr}</span>
      </div>

      {/* Total */}
      <div className="space-y-2.5">
        <div className="h-px bg-gradient-to-r from-border via-border/40 to-transparent" />
        <p className={cn(
          "text-2xl font-extrabold tabular-nums leading-none tracking-tight",
          total > 0 ? "text-emerald-600" : "text-muted-foreground/30",
        )}>
          {total > 0 ? formatInr(total) : "—"}
        </p>
        <div className="h-px bg-gradient-to-r from-border via-border/40 to-transparent" />
        {total === 0 && (
          <p className="text-[10px] text-muted-foreground leading-snug">No payments recorded yet</p>
        )}
      </div>

      {/* Method breakdown with proportion bars */}
      <div className="flex flex-col gap-2.5">
        {METHOD_META.map(({ key, label, dot, bar, color }) => {
          const amount = kpis.collectedTodayByMethod[key];
          const pct = total > 0 ? Math.round((amount / total) * 100) : 0;
          return (
            <div key={key} className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className={cn("size-1.5 rounded-full shrink-0", amount > 0 ? dot : "bg-muted-foreground/20")} />
                  <span className="text-[11px] text-muted-foreground">{label}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {total > 0 && amount > 0 && (
                    <span className="text-[10px] text-muted-foreground/50 tabular-nums">{pct}%</span>
                  )}
                  <span className={cn("text-[11px] tabular-nums font-semibold", amount > 0 ? color : "text-muted-foreground/25")}>
                    {amount > 0 ? formatInr(amount) : "—"}
                  </span>
                </div>
              </div>
              <div className="h-1 w-full rounded-full bg-border/60 overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all duration-500", amount > 0 ? bar : "")}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Recent Settlements ────────────────────────────────────────────────────

type SettlementFilter = "today" | "7d" | "30d" | "all";

const FILTER_LABELS: Record<SettlementFilter, string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  all: "All time",
};

function filterSettlements(rows: FolioRow[], filter: SettlementFilter): FolioRow[] {
  if (filter === "all") return rows;
  const now = new Date();
  const cutoff = new Date(now);
  if (filter === "today") {
    cutoff.setHours(0, 0, 0, 0);
  } else if (filter === "7d") {
    cutoff.setDate(cutoff.getDate() - 7);
  } else {
    cutoff.setDate(cutoff.getDate() - 30);
  }
  const cutoffDate = cutoff.toISOString().slice(0, 10);
  return rows.filter((r) => r.reservation.checkOutDate >= cutoffDate);
}

function RecentSettlements({ folios }: { folios: FolioRow[] }) {
  const [filter, setFilter] = useState<SettlementFilter>("today");
  const [search, setSearch] = useState("");

  const allSettled = folios.filter(
    (r) => r.reservation.status === "checked_out" && r.folio.balanceDue <= 0,
  );
  const searched = search.trim()
    ? allSettled.filter(
        (r) =>
          r.guest.fullName.toLowerCase().includes(search.toLowerCase()) ||
          (r.guest.phone ?? "").includes(search) ||
          r.reservation.source.toLowerCase().includes(search.toLowerCase()),
      )
    : allSettled;
  const visible = filterSettlements(searched, filter);

  return (
    <div>
      {/* Section header */}
      <div className="flex flex-col gap-2 mb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <CheckCircle2Icon className="size-4 text-emerald-500 shrink-0" />
          <span className="text-sm font-semibold tracking-tight">Recent Settlements</span>
          <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-600 text-white tabular-nums">
            {visible.length}
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Search */}
          <div className="relative">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
            <Input
              className="pl-7 h-7 text-xs w-44"
              placeholder="Search guest…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {/* Filter chips */}
          <div className="flex items-center gap-1">
            {(Object.keys(FILTER_LABELS) as SettlementFilter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors",
                  filter === f
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-transparent text-muted-foreground border-border hover:border-emerald-400 hover:text-emerald-700",
                )}
              >
                {f === "today" ? "Today" : f === "7d" ? "7d" : f === "30d" ? "30d" : "All"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No settled accounts for {FILTER_LABELS[filter].toLowerCase()}.
        </p>
      ) : (
        <div className="rounded-xl border border-border overflow-hidden">
          {/* Table header */}
          <div className="grid grid-cols-[1fr_6rem_5rem_5rem_2.5rem_6rem_4.5rem] gap-x-6 px-4 py-2 bg-muted/40 border-b border-border text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <span>Guest</span>
            <span>Source</span>
            <span>Method</span>
            <span className="text-right">Check-out</span>
            <span className="text-right">Nights</span>
            <span className="text-right">Total Bill</span>
            <span className="text-right">Actions</span>
          </div>
          {/* Rows */}
          <div className="divide-y divide-border/60">
            {visible.map((row) => {
              const nights = Math.max(
                1,
                Math.round(
                  (new Date(row.reservation.checkOutDate).getTime() -
                    new Date(row.reservation.checkInDate).getTime()) /
                    86_400_000,
                ),
              );
              const lastPayment = row.payments[row.payments.length - 1];
              return (
                <div
                  key={row.folio.id}
                  className="grid grid-cols-[1fr_6rem_5rem_5rem_2.5rem_6rem_4.5rem] gap-x-6 px-4 py-3 items-center hover:bg-muted/30 transition-colors"
                >
                  {/* Guest */}
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="size-8 rounded-full bg-slate-800 text-white text-[10px] font-bold flex items-center justify-center shrink-0 select-none">
                      {guestInitials(row.guest.fullName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-sm font-medium truncate">{row.guest.fullName}</span>
                        {row.guest.isVip && <span className="text-yellow-500 text-xs shrink-0">★</span>}
                      </div>
                    </div>
                  </div>
                  {/* Source */}
                  <span className="text-xs text-foreground truncate">{row.reservation.source || "—"}</span>
                  {/* Method */}
                  <div className="flex items-center gap-1.5 min-w-0">
                    {lastPayment && (
                      <span className={cn("size-1.5 rounded-full shrink-0", METHOD_DOT[lastPayment.method] ?? "bg-muted-foreground")} />
                    )}
                    <span className="text-xs text-foreground truncate">
                      {lastPayment ? methodLabel(lastPayment.method) : "—"}
                    </span>
                  </div>
                  {/* Check-out date */}
                  <span className="text-xs text-foreground tabular-nums text-right whitespace-nowrap">
                    {new Date(`${row.reservation.checkOutDate}T00:00:00`).toLocaleDateString("en-IN", {
                      day: "numeric", month: "short",
                    })}
                  </span>
                  {/* Nights */}
                  <span className="text-xs text-foreground tabular-nums text-right">{nights}n</span>
                  {/* Total */}
                  <span className="text-sm font-semibold tabular-nums text-right">{formatInr(row.folio.total)}</span>
                  {/* Actions */}
                  <div className="flex items-center gap-1 justify-end">
                    <a
                      href={`/invoice/${row.folio.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Invoice"
                      className="inline-flex items-center justify-center size-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                      <FileTextIcon className="size-3.5" />
                    </a>
                    {row.payments.length > 0 && (
                      <a
                        href={`/receipt/${row.payments[row.payments.length - 1].id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Last payment receipt"
                        className="inline-flex items-center justify-center size-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      >
                        <ReceiptIcon className="size-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Board ─────────────────────────────────────────────────────────────

export function BillingBoard({
  folios,
  kpis,
  collectPaymentAction,
  addFolioChargeAction,
}: BillingBoardProps) {
  const inHouseCount = folios.filter((r) => r.reservation.status === "checked_in").length;
  const preArrivalCount = folios.filter((r) => r.reservation.status === "confirmed").length;
  const activeCount = inHouseCount + preArrivalCount;
  const noShowCount = folios.filter((r) => r.reservation.status === "no_show").length;

  const settledCount = folios.filter(
    (r) => r.reservation.status === "checked_out" && r.folio.balanceDue <= 0,
  ).length;

  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-start">

      {/* ── Left sidebar ── */}
      <aside className="w-full sm:w-56 shrink-0 flex flex-col gap-2.5">
        <CollectedTodayBlock kpis={kpis} />
        <KpiTile
          label="Active Accounts"
          value={String(kpis.activeAccounts)}
          sub={`${inHouseCount} in-house · ${preArrivalCount} pre-arrival`}
          icon={<UsersIcon className="size-4" />}
          accent="blue"
        />
        <KpiTile
          label="Total Outstanding"
          value={formatInr(kpis.totalOutstanding)}
          sub={kpis.totalOutstanding > 0 ? "across open folios" : "all settled"}
          icon={<AlertCircleIcon className="size-4" />}
          accent={kpis.totalOutstanding > 0 ? "red" : "green"}
        />
        <KpiTile
          label="Credit Pending"
          value={formatInr(kpis.creditPendingAmount)}
          sub={
            kpis.creditPendingCount > 0
              ? `${kpis.creditPendingCount} credit checkout${kpis.creditPendingCount === 1 ? "" : "s"}`
              : "no credit checkouts"
          }
          icon={<AlertCircleIcon className="size-4" />}
          accent={kpis.creditPendingCount > 0 ? "amber" : undefined}
        />
        <KpiTile
          label="No Shows"
          value={String(noShowCount)}
          sub={noShowCount === 1 ? "reservation" : "reservations"}
          icon={<XCircleIcon className="size-4" />}
          accent={noShowCount > 0 ? "red" : undefined}
        />
      </aside>

      {/* ── Right content ── */}
      <div className="flex-1 min-w-0">
        <Tabs defaultValue="active">
          <TabsList className="mb-4">
            <TabsTrigger value="active" className="gap-2">
              Active
              <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-semibold bg-blue-600 text-white">
                {activeCount}
              </span>
            </TabsTrigger>
            <TabsTrigger value="settlements" className="gap-2">
              Closed
              <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-semibold bg-emerald-600 text-white">
                {settledCount}
              </span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="active">
            <KanbanBoard
              folios={folios}
              collectPaymentAction={collectPaymentAction}
              addFolioChargeAction={addFolioChargeAction}
            />
          </TabsContent>

          <TabsContent value="settlements">
            <RecentSettlements folios={folios} />
          </TabsContent>
        </Tabs>
      </div>

    </div>
  );
}
