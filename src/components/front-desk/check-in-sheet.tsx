"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { PlusIcon, Trash2Icon, AlertTriangleIcon, CheckCircle2Icon, IdCardIcon, CrownIcon, ShieldAlertIcon } from "lucide-react";
import { toast } from "sonner";

import { checkInReservationAction } from "@/app/actions/pms-actions";
import { Badge } from "@/components/ui/badge";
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
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { Folio, Guest, Reservation, Room, RoomType } from "@/lib/pms/types";

type AccompanyingGuestForm = { fullName: string; idType: string; idNumber: string };

type Props = {
  reservation: Reservation;
  guest: Guest;
  roomType?: RoomType;
  folio?: Folio;
  availableRooms: Array<Room & { roomType: RoomType }>;
};

const ID_TYPES = ["Aadhaar", "Passport", "Driving Licence", "Voter ID", "PAN", "Other"];

function nightsBetween(checkIn: string, checkOut: string): number {
  const a = new Date(`${checkIn}T00:00:00Z`).getTime();
  const b = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Math.max(1, Math.round((b - a) / 86_400_000));
}

function formatInr(n: number) {
  return "₹" + n.toLocaleString("en-IN");
}

export function CheckInSheet({ reservation, guest, roomType, folio, availableRooms }: Props) {
  const [open, setOpen] = useState(false);
  const [roomId, setRoomId] = useState(availableRooms[0]?.id ?? "");
  const [keyCards, setKeyCards] = useState(reservation.adults);
  const [primaryIdType, setPrimaryIdType] = useState(guest.idType ?? "");
  const [primaryIdNumber, setPrimaryIdNumber] = useState(guest.idNumber ?? "");
  const [accompanying, setAccompanying] = useState<AccompanyingGuestForm[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const wasSubmittingRef = useRef(false);

  const [state, formAction, pending] = useActionState(checkInReservationAction, null);

  useEffect(() => {
    if (pending) {
      wasSubmittingRef.current = true;
      return;
    }
    if (!wasSubmittingRef.current) return;
    wasSubmittingRef.current = false;
    if (state === null) {
      toast.success("Guest checked in successfully.");
      setOpen(false);
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state, pending]);

  const nights = nightsBetween(reservation.checkInDate, reservation.checkOutDate);
  const additionalAdults = Math.max(0, reservation.adults - 1);
  const hasId = !!(guest.idType && guest.idNumber);
  const depositPending = reservation.depositStatus === "pending";

  // Folio amounts
  const folioTotal = folio?.total ?? 0;
  const folioAmountPaid = folio?.amountPaid ?? 0;
  const folioBalance = folio?.balanceDue ?? folioTotal;

  const accompanyingJson = JSON.stringify(
    accompanying.map((ag) => ({
      fullName: ag.fullName.trim(),
      idType: ag.idType.trim() || undefined,
      idNumber: ag.idNumber.trim() || undefined,
    })),
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button size="sm">Check In</Button>} />
      <SheetContent side="right" className="sm:max-w-md w-full flex flex-col gap-0 p-0">
        <SheetHeader className="px-5 pt-5 pb-4 border-b">
          <div className="flex items-center gap-2 flex-wrap">
            <SheetTitle className="text-base font-semibold">Check In — {guest.fullName}</SheetTitle>
            {guest.isVip && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500 text-white border border-amber-500">
                <CrownIcon className="size-3" /> VIP
              </span>
            )}
          </div>
          <SheetDescription className="text-xs">
            {reservation.checkInDate} → {reservation.checkOutDate} · {nights} night{nights !== 1 ? "s" : ""}
            {roomType ? ` · ${roomType.name}` : ""}
            {" · "}{reservation.adults} adult{reservation.adults !== 1 ? "s" : ""}
            {reservation.children > 0 ? `, ${reservation.children} child${reservation.children !== 1 ? "ren" : ""}` : ""}
          </SheetDescription>
        </SheetHeader>

        <form ref={formRef} action={formAction} className="flex flex-col flex-1 overflow-hidden">
          <input type="hidden" name="reservationId" value={reservation.id} />
          <input type="hidden" name="accompanyingGuests" value={accompanyingJson} />

          <div className="flex flex-col gap-5 px-5 py-5 flex-1 overflow-y-auto">

            {/* Blacklist warning — must be the first thing staff see */}
            {guest.isBlacklisted && (
              <div className="flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 px-4 py-3">
                <ShieldAlertIcon className="size-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-700">Blacklisted Guest</p>
                  <p className="text-xs text-red-600 mt-0.5">
                    This guest is on the hotel blacklist. Do not proceed with check-in without manager approval.
                  </p>
                </div>
              </div>
            )}

            {/* Bill summary */}
            {folio && (
              <section className="rounded-lg border bg-muted/30 px-4 py-3 space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Bill Summary</p>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Room charges</span>
                  <span>{formatInr(folio.subtotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">GST (12%)</span>
                  <span>{formatInr(folio.taxTotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total</span>
                  <span className="font-medium">{formatInr(folioTotal)}</span>
                </div>
                {folioAmountPaid > 0 && (
                  <div className="flex justify-between text-sm text-emerald-700">
                    <span>Advance paid</span>
                    <span>−{formatInr(folioAmountPaid)}</span>
                  </div>
                )}
                <Separator />
                <div className="flex justify-between font-semibold">
                  <span>Balance due</span>
                  <span className={folioBalance > 0 ? "text-destructive" : "text-emerald-700"}>
                    {formatInr(folioBalance)}
                  </span>
                </div>
              </section>
            )}

            {/* Deposit warning */}
            {depositPending && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-800">
                <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-amber-500" />
                <p>Deposit not yet collected. Confirm payment from guest before completing check-in.</p>
              </div>
            )}

            {/* Room assignment */}
            <section className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Room Assignment{roomType ? ` — ${roomType.name}` : ""}
              </label>
              {availableRooms.length === 0 ? (
                <p className="text-sm text-destructive">
                  No available {roomType?.name ?? ""} rooms right now.
                </p>
              ) : (
                <Select name="roomId" value={roomId} onValueChange={(v) => v && setRoomId(v)} required>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select a room…" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableRooms.map((room) => (
                      <SelectItem key={room.id} value={room.id}>
                        <span className="font-medium">Room {room.roomNumber}</span>
                        {room.floorLabel && (
                          <span className="ml-2 text-muted-foreground text-xs">Floor {room.floorLabel}</span>
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </section>

            {/* Key cards */}
            <section className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Key Cards to Issue
              </label>
              <div className="flex items-center gap-3">
                <Button type="button" variant="outline" size="icon-sm" onClick={() => setKeyCards((k) => Math.max(1, k - 1))}>−</Button>
                <span className="w-8 text-center font-semibold tabular-nums">{keyCards}</span>
                <Button type="button" variant="outline" size="icon-sm" onClick={() => setKeyCards((k) => Math.min(10, k + 1))}>+</Button>
                <input type="hidden" name="keyCardsIssued" value={keyCards} />
              </div>
            </section>

            <Separator />

            {/* Primary guest ID */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Primary Guest ID
                </label>
                {hasId && (
                  <Badge variant="outline" className="border-emerald-600 bg-emerald-600 text-white text-[10px] gap-1">
                    <CheckCircle2Icon className="size-3" /> On file
                  </Badge>
                )}
              </div>

              {hasId ? (
                <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2.5 text-sm">
                  <IdCardIcon className="size-4 text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">{guest.idType}:</span>
                  <span className="font-medium">{guest.idNumber}</span>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">No ID on file. Capture and save to CRM.</p>
                  <Select name="primaryIdType" value={primaryIdType} onValueChange={(v) => v && setPrimaryIdType(v)}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="ID type…" /></SelectTrigger>
                    <SelectContent>
                      {ID_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Input
                    name="primaryIdNumber"
                    placeholder="ID number"
                    value={primaryIdNumber}
                    onChange={(e) => setPrimaryIdNumber(e.target.value)}
                  />
                </div>
              )}
            </section>

            {/* Accompanying guests */}
            {reservation.adults > 1 && (
              <>
                <Separator />
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Additional Adults ({additionalAdults} expected)
                    </label>
                    <Button
                      type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs"
                      onClick={() => setAccompanying((p) => [...p, { fullName: "", idType: "", idNumber: "" }])}
                      disabled={accompanying.length >= additionalAdults}
                    >
                      <PlusIcon className="size-3" /> Add
                    </Button>
                  </div>

                  {accompanying.length === 0 && (
                    <p className="text-xs text-muted-foreground">Tap Add to register accompanying guests.</p>
                  )}

                  {accompanying.map((ag, index) => (
                    <div key={index} className="rounded-lg border bg-muted/30 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">Guest {index + 2}</span>
                        <Button
                          type="button" variant="ghost" size="icon-sm"
                          onClick={() => setAccompanying((p) => p.filter((_, i) => i !== index))}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2Icon className="size-3.5" />
                        </Button>
                      </div>
                      <Input
                        placeholder="Full name *"
                        value={ag.fullName}
                        onChange={(e) => setAccompanying((p) => p.map((x, i) => i === index ? { ...x, fullName: e.target.value } : x))}
                        required
                      />
                      <div className="flex gap-2">
                        <Select value={ag.idType} onValueChange={(v) => setAccompanying((p) => p.map((x, i) => i === index ? { ...x, idType: v ?? "" } : x))}>
                          <SelectTrigger className="flex-1"><SelectValue placeholder="ID type" /></SelectTrigger>
                          <SelectContent>
                            {ID_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Input
                          className="flex-1" placeholder="ID number"
                          value={ag.idNumber}
                          onChange={(e) => setAccompanying((p) => p.map((x, i) => i === index ? { ...x, idNumber: e.target.value } : x))}
                        />
                      </div>
                    </div>
                  ))}
                </section>
              </>
            )}
          </div>

          <SheetFooter className="border-t px-5 py-4 gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={pending || !roomId}>
              {pending ? "Checking in…" : `Confirm Check In${folioBalance > 0 ? ` · ${formatInr(folioBalance)}` : ""}`}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
