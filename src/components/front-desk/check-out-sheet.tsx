"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { formatInr } from "@/lib/pms/format";
import type { Folio, FolioCharge, Guest, Reservation, Room, RoomType } from "@/lib/pms/types";

type Props = {
  reservation: Reservation;
  guest: Guest;
  room?: Room & { roomType: RoomType };
  folio?: Folio;
  charges?: FolioCharge[];
  settleAction: (
    prevState: { error?: string } | null,
    formData: FormData,
  ) => Promise<{ error?: string } | null>;
  creditAction: (
    prevState: { error?: string } | null,
    formData: FormData,
  ) => Promise<{ error?: string } | null>;
};

type Mode = "idle" | "pay" | "credit";

function nightsBetween(checkIn: string, checkOut: string): number {
  const a = new Date(`${checkIn}T00:00:00Z`).getTime();
  const b = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Math.max(1, Math.round((b - a) / 86_400_000));
}

export function CheckOutSheet({ reservation, guest, room, folio, charges = [], settleAction, creditAction }: Props) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("idle");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentReference, setPaymentReference] = useState("");
  const balance = folio?.balanceDue ?? 0;
  const [paymentAmount, setPaymentAmount] = useState(balance);
  const nights = nightsBetween(reservation.checkInDate, reservation.checkOutDate);

  const settleSubmittingRef = useRef(false);
  const creditSubmittingRef = useRef(false);

  const [settleState, settleFormAction, settlePending] = useActionState(settleAction, null);
  const [creditState, creditFormAction, creditPending] = useActionState(creditAction, null);

  useEffect(() => {
    if (settlePending) { settleSubmittingRef.current = true; return; }
    if (!settleSubmittingRef.current) return;
    settleSubmittingRef.current = false;
    if (settleState === null) {
      toast.success("Guest checked out successfully.");
      setOpen(false);
    } else if (settleState.error) {
      toast.error(settleState.error);
    }
  }, [settleState, settlePending]);

  useEffect(() => {
    if (creditPending) { creditSubmittingRef.current = true; return; }
    if (!creditSubmittingRef.current) return;
    creditSubmittingRef.current = false;
    if (creditState === null) {
      toast.success("Guest checked out on credit.");
      setOpen(false);
    } else if (creditState.error) {
      toast.error(creditState.error);
    }
  }, [creditState, creditPending]);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) { setMode("idle"); setPaymentReference(""); }
    if (next) { setPaymentAmount(balance); }
  }

  const chargesTotal = folio?.chargesTotal ?? 0;

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger render={<Button size="sm" variant="outline">Check Out</Button>} />
      <SheetContent side="right" className="sm:max-w-md w-full flex flex-col gap-0 p-0">
        <SheetHeader className="px-5 pt-5 pb-4 border-b">
          <SheetTitle className="text-base font-semibold">Check Out — {guest.fullName}</SheetTitle>
        </SheetHeader>

        <div className="flex flex-col flex-1 overflow-y-auto px-5 py-5 gap-5">
          {/* Stay summary */}
          <div className="rounded-lg border bg-muted/30 px-4 py-3 space-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Stay</p>
            {room && (
              <p className="text-sm font-medium">
                Room {room.roomNumber}
                <span className="text-muted-foreground font-normal"> · {room.roomType.name}</span>
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              {reservation.checkInDate} → {reservation.checkOutDate}
              {" · "}{nights} night{nights !== 1 ? "s" : ""}
            </p>
            <p className="text-sm text-muted-foreground">
              {reservation.adults} adult{reservation.adults !== 1 ? "s" : ""}
              {reservation.children > 0 ? `, ${reservation.children} child${reservation.children !== 1 ? "ren" : ""}` : ""}
              {" · "}{reservation.keyCardsIssued} key card{reservation.keyCardsIssued !== 1 ? "s" : ""} to collect
            </p>
          </div>

          {/* Final bill */}
          {folio && (
            <section className="rounded-lg border bg-muted/30 px-4 py-3 space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Final Bill</p>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Room charges</span>
                <span>{formatInr(folio.subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">GST (12%)</span>
                <span>{formatInr(folio.taxTotal)}</span>
              </div>
              {chargesTotal > 0 && (
                <>
                  {charges.map((c) => (
                    <div key={c.id} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{c.description}</span>
                      <span>{formatInr(c.amount)}</span>
                    </div>
                  ))}
                </>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Total</span>
                <span className="font-medium">{formatInr(folio.total)}</span>
              </div>
              {folio.amountPaid > 0 && (
                <div className="flex justify-between text-sm text-emerald-700">
                  <span>Already paid</span>
                  <span>−{formatInr(folio.amountPaid)}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between font-semibold">
                <span>Balance Due</span>
                <span className={balance > 0 ? "text-destructive" : "text-emerald-700"}>
                  {formatInr(balance)}
                </span>
              </div>
            </section>
          )}

          {/* Fully settled — no actions needed */}
          {balance === 0 && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-700">
              Account fully settled. Ready to check out.
            </div>
          )}

          {/* Balance due — choose path */}
          {balance > 0 && mode === "idle" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Balance of {formatInr(balance)} outstanding
              </p>
              <Button className="w-full" onClick={() => setMode("pay")}>
                Collect Payment &amp; Check Out
              </Button>
              <Button variant="outline" className="w-full" onClick={() => setMode("credit")}>
                Check Out on Credit
              </Button>
            </div>
          )}

          {/* Pay path */}
          {mode === "pay" && (
            <form action={settleFormAction} className="space-y-3">
              <input type="hidden" name="reservationId" value={reservation.id} />
              {folio && <input type="hidden" name="folioId" value={folio.id} />}
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Collect Payment</p>
              <Input
                name="paymentAmount"
                type="number"
                min={1}
                max={balance}
                value={paymentAmount}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setPaymentAmount(isNaN(v) ? 0 : Math.max(0, Math.min(v, balance)));
                }}
                step={1}
                required
              />
              <Select name="paymentMethod" value={paymentMethod} onValueChange={(v) => { if (v) { setPaymentMethod(v); setPaymentReference(""); } }}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                </SelectContent>
              </Select>
              {paymentMethod !== "cash" && (
                <Input
                  name="paymentReference"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder={paymentMethod === "upi" ? "UTR / UPI reference" : paymentMethod === "card" ? "Last 4 digits / approval code" : "Transaction reference"}
                />
              )}
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setMode("idle")}>Back</Button>
                <Button type="submit" className="flex-1" disabled={settlePending || paymentAmount <= 0}>
                  {settlePending ? "Processing…" : `Collect ${formatInr(paymentAmount)} & Check Out`}
                </Button>
              </div>
            </form>
          )}

          {/* Credit path */}
          {mode === "credit" && (
            <form action={creditFormAction} className="space-y-3">
              <input type="hidden" name="reservationId" value={reservation.id} />
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-800">
                Guest will leave with {formatInr(balance)} outstanding. Add a note for the record.
              </div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Credit Note <span className="text-destructive">*</span></p>
              <Input
                name="creditNote"
                placeholder="e.g. Owner account — Rajan Shah, collect by Friday"
                required
                minLength={5}
              />
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setMode("idle")}>Back</Button>
                <Button type="submit" variant="outline" className="flex-1 border-amber-300 text-amber-800 hover:bg-amber-50" disabled={creditPending}>
                  {creditPending ? "Processing…" : "Confirm Credit Checkout"}
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* Settled checkout footer */}
        {balance === 0 && (
          <div className="border-t px-5 py-4 flex gap-2">
            <form action={settleFormAction} className="flex gap-2 w-full">
              <input type="hidden" name="reservationId" value={reservation.id} />
              {folio && <input type="hidden" name="folioId" value={folio.id} />}
              <input type="hidden" name="paymentAmount" value="0" />
              <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" className="flex-1" disabled={settlePending}>
                {settlePending ? "Processing…" : "Confirm Check Out"}
              </Button>
            </form>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
