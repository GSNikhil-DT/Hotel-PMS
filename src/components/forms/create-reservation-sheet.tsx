"use client";

import { type ReactNode, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { Button, buttonVariants } from "@/components/ui/button";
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
  SheetClose,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { RoomType } from "@/lib/pms";
import { cn } from "@/lib/utils";

type ReservationFormDefaults = {
  reservationId?: string;
  guestName?: string;
  phone?: string;
  depositStatus?: "pending" | "paid";
  source?: string;
  checkInDate?: string;
  checkOutDate?: string;
  adults?: number;
  children?: number;
  notes?: string;
  roomTypeId?: string;
  rateOverride?: number;
};

type ReservationValidationRow = {
  reservationId: string;
  phone?: string;
  status: string;
  checkInDate: string;
  checkOutDate: string;
  roomTypeId?: string | null;
};

type RoomSnapshot = {
  roomTypeId: string;
  isActive: boolean;
  status: string;
};

type CreateReservationSheetProps = {
  action: (formData: FormData) => void | Promise<void>;
  existingRows: ReservationValidationRow[];
  operationalRoomCount: number;
  roomTypes: RoomType[];
  rooms: RoomSnapshot[];
  mode?: "create" | "edit";
  triggerLabel?: ReactNode;
  triggerVariant?: "default" | "outline" | "secondary" | "ghost";
  triggerSize?: "default" | "sm";
  initialValues?: ReservationFormDefaults;
};

function dateOnly(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function nightsBetween(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;
  const a = new Date(`${checkIn}T00:00:00Z`).getTime();
  const b = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

const TAX_RATE = 0.12;

export function CreateReservationSheet({
  action,
  existingRows,
  operationalRoomCount,
  roomTypes,
  rooms,
  mode = "create",
  triggerLabel,
  triggerVariant = "default",
  triggerSize = "default",
  initialValues,
}: CreateReservationSheetProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const formDefaults = useMemo(() => {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return {
      checkInDate: initialValues?.checkInDate ?? dateOnly(now),
      checkOutDate: initialValues?.checkOutDate ?? dateOnly(tomorrow),
      depositStatus: initialValues?.depositStatus ?? "pending",
      source: initialValues?.source ?? "walk_in",
      adults: initialValues?.adults ?? 1,
      children: initialValues?.children ?? 0,
      roomTypeId: initialValues?.roomTypeId ?? (roomTypes[0]?.id ?? ""),
    };
  }, [
    initialValues?.adults,
    initialValues?.checkInDate,
    initialValues?.checkOutDate,
    initialValues?.children,
    initialValues?.depositStatus,
    initialValues?.source,
    initialValues?.roomTypeId,
    roomTypes,
  ]);

  const [checkInDate, setCheckInDate] = useState(formDefaults.checkInDate);
  const [checkOutDate, setCheckOutDate] = useState(formDefaults.checkOutDate);
  const [roomTypeId, setRoomTypeId] = useState(formDefaults.roomTypeId);
  const [rateOverride, setRateOverride] = useState(initialValues?.rateOverride != null ? String(initialValues.rateOverride) : "");
  const [adults, setAdults] = useState(formDefaults.adults);
  const [children, setChildren] = useState(formDefaults.children);

  const selectedRoomType = roomTypes.find((rt) => rt.id === roomTypeId);
  const nights = nightsBetween(checkInDate, checkOutDate);
  const effectiveRate = (rateOverride !== "" && Number(rateOverride) > 0) ? Number(rateOverride) : (selectedRoomType?.baseRate ?? 0);
  const subtotal = effectiveRate * nights;
  const taxTotal = Math.round(subtotal * TAX_RATE);
  const total = subtotal + taxTotal;

  const availability = useMemo(() => {
    if (!roomTypeId || !checkInDate || !checkOutDate || checkOutDate <= checkInDate) return null;
    const totalOfType = rooms.filter(
      (r) => r.roomTypeId === roomTypeId && r.isActive && r.status !== "out_of_service" && r.status !== "out_of_order",
    ).length;
    if (totalOfType === 0) return { total: 0, available: 0 };
    const excludeId = initialValues?.reservationId;
    let peakBooked = 0;
    for (
      let cur = new Date(`${checkInDate}T00:00:00`);
      cur < new Date(`${checkOutDate}T00:00:00`);
      cur.setDate(cur.getDate() + 1)
    ) {
      const dk = cur.toISOString().slice(0, 10);
      const booked = existingRows.filter(
        (row) =>
          row.reservationId !== excludeId &&
          isActiveStatus(row.status) &&
          row.roomTypeId === roomTypeId &&
          row.checkInDate <= dk &&
          row.checkOutDate > dk,
      ).length;
      peakBooked = Math.max(peakBooked, booked);
    }
    return { total: totalOfType, available: Math.max(0, totalOfType - peakBooked) };
  }, [roomTypeId, checkInDate, checkOutDate, rooms, existingRows, initialValues?.reservationId]);

  const title = mode === "edit" ? "Edit Reservation" : "New Reservation";

  function resetState() {
    setCheckInDate(formDefaults.checkInDate);
    setCheckOutDate(formDefaults.checkOutDate);
    setRoomTypeId(formDefaults.roomTypeId);
    setRateOverride("");
    setAdults(formDefaults.adults);
    setChildren(formDefaults.children);
    setErrorMessage(null);
  }

  return (
    <Sheet open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetState(); }}>
      <SheetTrigger
        className={cn(
          buttonVariants({ variant: triggerVariant, size: triggerSize }),
          triggerSize === "default" ? "h-9" : "",
        )}
      >
        {triggerLabel ?? (mode === "edit" ? "Edit" : "New Reservation")}
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl flex flex-col gap-0 p-0">
        <SheetHeader className="px-5 pt-5 pb-4 border-b">
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>

        <form
          className="flex flex-col flex-1"
          onSubmit={async (event) => {
            event.preventDefault();
            setErrorMessage(null);
            const form = event.currentTarget;
            const formData = new FormData(form);
            formData.set("roomTypeId", roomTypeId);
            if (rateOverride !== "" && Number(rateOverride) > 0) {
              formData.set("rateOverride", rateOverride);
            }

            const precheck = validateReservationBeforeSave(formData, existingRows, operationalRoomCount, rooms);
            if (precheck.blockingError) {
              setErrorMessage(precheck.blockingError);
              return;
            }

            setIsSubmitting(true);
            try {
              await action(formData);
              setOpen(false);
              router.refresh();
            } catch (error) {
              setErrorMessage(error instanceof Error ? error.message : "Could not save reservation.");
            } finally {
              setIsSubmitting(false);
            }
          }}
        >
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
            {initialValues?.reservationId ? (
              <input type="hidden" name="reservationId" value={initialValues.reservationId} />
            ) : null}
            <input type="hidden" name="actor" value="Reservations Desk" />

            {/* Guest */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Guest</p>
              <Input name="guestName" placeholder="Guest full name" defaultValue={initialValues?.guestName} required />
              <Input name="phone" placeholder="Phone number" defaultValue={initialValues?.phone} />
            </div>

            {/* Room Type */}
            {roomTypes.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Room Type</p>
                <Select value={roomTypeId} onValueChange={(v) => v && setRoomTypeId(v)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select room type…" />
                  </SelectTrigger>
                  <SelectContent>
                    {roomTypes.map((rt) => (
                      <SelectItem key={rt.id} value={rt.id}>
                        <span className="font-medium">{rt.name}</span>
                        <span className="ml-2 text-muted-foreground text-xs">
                          ₹{rt.baseRate.toLocaleString("en-IN")}/night · max {rt.maxOccupancy} guests
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {availability && nights > 0 && (
                  availability.available === 0 ? (
                    <p className="text-xs font-medium text-destructive">
                      Sold out for selected dates — no rooms of this type available.
                    </p>
                  ) : availability.available === 1 ? (
                    <p className="text-xs font-medium text-amber-600">
                      Last room available for selected dates.
                    </p>
                  ) : (
                    <p className="text-xs text-emerald-700">
                      {availability.available} of {availability.total} room{availability.total !== 1 ? "s" : ""} available for selected dates.
                    </p>
                  )
                )}
              </div>
            )}

            {/* Stay Dates */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Stay</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Check-in</p>
                  <Input
                    name="checkInDate"
                    type="date"
                    value={checkInDate}
                    onChange={(e) => setCheckInDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Check-out</p>
                  <Input
                    name="checkOutDate"
                    type="date"
                    value={checkOutDate}
                    onChange={(e) => setCheckOutDate(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Adults</p>
                  <Input
                    name="adults"
                    type="number"
                    min={1}
                    value={adults}
                    onChange={(e) => setAdults(Math.max(1, Number(e.target.value)))}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Children</p>
                  <Input
                    name="children"
                    type="number"
                    min={0}
                    value={children}
                    onChange={(e) => setChildren(Math.max(0, Number(e.target.value)))}
                    required
                  />
                </div>
              </div>
            </div>

            {/* Price estimate */}
            {nights > 0 && selectedRoomType && (
              <div className="rounded-lg border bg-muted/30 px-4 py-3 space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estimated Bill</p>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground flex-1">
                    Rate/night {rateOverride !== "" && Number(rateOverride) > 0
                      ? <span className="line-through">₹{selectedRoomType.baseRate.toLocaleString("en-IN")}</span>
                      : `₹${selectedRoomType.baseRate.toLocaleString("en-IN")}`}
                  </span>
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    value={rateOverride}
                    onChange={(e) => setRateOverride(e.target.value)}
                    placeholder={`Override rate (default ₹${selectedRoomType.baseRate.toLocaleString("en-IN")})`}
                    className="h-7 text-xs w-48"
                  />
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    ₹{effectiveRate.toLocaleString("en-IN")} × {nights} night{nights !== 1 ? "s" : ""}
                  </span>
                  <span>₹{subtotal.toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">GST (12%)</span>
                  <span>₹{taxTotal.toLocaleString("en-IN")}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-semibold">
                  <span>Total</span>
                  <span>₹{total.toLocaleString("en-IN")}</span>
                </div>
              </div>
            )}

            {/* Booking details */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Booking</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Deposit Status</p>
                  <Select name="depositStatus" defaultValue={formDefaults.depositStatus}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Deposit Pending</SelectItem>
                      <SelectItem value="paid">Deposit Paid</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Source</p>
                  <Select name="source" defaultValue={formDefaults.source}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="walk_in">Walk-in</SelectItem>
                      <SelectItem value="phone">Phone</SelectItem>
                      <SelectItem value="online">Online</SelectItem>
                      <SelectItem value="direct">Direct</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Input name="notes" placeholder="Notes (optional)" defaultValue={initialValues?.notes} />
            </div>

            {errorMessage ? <p className="text-xs text-destructive">{errorMessage}</p> : null}
          </div>

          <SheetFooter className="border-t px-5 py-4 gap-2">
            <SheetClose render={<Button type="button" variant="outline" className="flex-1" />}>
              Cancel
            </SheetClose>
            <Button type="submit" disabled={isSubmitting} className="flex-1">
              {isSubmitting ? "Saving…" : mode === "edit" ? "Save Changes" : "Save Reservation"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function isActiveStatus(status: string): boolean {
  return status !== "cancelled" && status !== "no_show" && status !== "checked_out";
}

function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function validateReservationBeforeSave(
  formData: FormData,
  existingRows: ReservationValidationRow[],
  operationalRoomCount: number,
  rooms: RoomSnapshot[],
): { blockingError?: string } {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  const checkInDate = String(formData.get("checkInDate") ?? "");
  const checkOutDate = String(formData.get("checkOutDate") ?? "");
  const phone = String(formData.get("phone") ?? "").trim();
  const roomTypeId = String(formData.get("roomTypeId") ?? "").trim() || null;

  if (checkOutDate <= checkInDate) {
    return { blockingError: "Check-out date must be after check-in date." };
  }

  const duplicate = phone
    ? existingRows.find((row) => {
        if (row.reservationId === reservationId) return false;
        if (!row.phone) return false;
        if (row.phone.trim() !== phone) return false;
        return overlaps(checkInDate, checkOutDate, row.checkInDate, row.checkOutDate);
      })
    : undefined;
  if (duplicate) {
    return { blockingError: `Possible duplicate: same phone overlaps reservation ${duplicate.reservationId}.` };
  }

  // Per-type capacity check (most precise — only runs when room type is selected)
  if (roomTypeId) {
    const totalOfType = rooms.filter(
      (r) => r.roomTypeId === roomTypeId && r.isActive && r.status !== "out_of_service" && r.status !== "out_of_order",
    ).length;
    let peakBooked = 0;
    for (
      let current = new Date(`${checkInDate}T00:00:00`);
      current < new Date(`${checkOutDate}T00:00:00`);
      current.setDate(current.getDate() + 1)
    ) {
      const dateKey = current.toISOString().slice(0, 10);
      const booked = existingRows.filter((row) => {
        if (row.reservationId === reservationId) return false;
        if (!isActiveStatus(row.status)) return false;
        if (row.roomTypeId !== roomTypeId) return false;
        return row.checkInDate <= dateKey && row.checkOutDate > dateKey;
      }).length;
      peakBooked = Math.max(peakBooked, booked);
    }
    if (peakBooked >= totalOfType) {
      return { blockingError: `This room type is sold out for selected dates.` };
    }
  }

  // Fallback: total hotel capacity check
  let peakDemand = 0;
  for (
    let current = new Date(`${checkInDate}T00:00:00`);
    current < new Date(`${checkOutDate}T00:00:00`);
    current.setDate(current.getDate() + 1)
  ) {
    const dateKey = current.toISOString().slice(0, 10);
    const demand = existingRows.filter((row) => {
      if (row.reservationId === reservationId) return false;
      if (!isActiveStatus(row.status)) return false;
      return row.checkInDate <= dateKey && row.checkOutDate > dateKey;
    }).length;
    peakDemand = Math.max(peakDemand, demand + 1);
  }

  const gap = Math.max(0, peakDemand - operationalRoomCount);
  if (gap > 0) {
    return { blockingError: `Hotel capacity exceeded by ${gap} room(s) for selected dates.` };
  }

  return {};
}
