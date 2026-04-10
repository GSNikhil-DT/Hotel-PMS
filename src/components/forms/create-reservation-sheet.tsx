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
import {
  SheetClose,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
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
};

type ReservationValidationRow = {
  reservationId: string;
  phone?: string;
  status: string;
  checkInDate: string;
  checkOutDate: string;
};

type CreateReservationSheetProps = {
  action: (formData: FormData) => void | Promise<void>;
  existingRows: ReservationValidationRow[];
  operationalRoomCount: number;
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

export function CreateReservationSheet({
  action,
  existingRows,
  operationalRoomCount,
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
    };
  }, [
    initialValues?.adults,
    initialValues?.checkInDate,
    initialValues?.checkOutDate,
    initialValues?.children,
    initialValues?.depositStatus,
    initialValues?.source,
  ]);

  const title = mode === "edit" ? "Edit Reservation" : "New Reservation";

  return (
    <Sheet open={open} onOpenChange={(v) => { setOpen(v); if (!v) setErrorMessage(null); }}>
      <SheetTrigger
        className={cn(
          buttonVariants({ variant: triggerVariant, size: triggerSize }),
          triggerSize === "default" ? "h-9" : "",
        )}
      >
        {triggerLabel ?? (mode === "edit" ? "Edit" : "New Reservation")}
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>

        <form
          className="grid h-full grid-rows-[1fr_auto]"
          onSubmit={async (event) => {
            event.preventDefault();
            setErrorMessage(null);
            const form = event.currentTarget;
            const formData = new FormData(form);

            const precheck = validateReservationBeforeSave(formData, existingRows, operationalRoomCount);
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
          <div className="mt-2 grid gap-4 overflow-y-auto px-4 pb-6">
            {initialValues?.reservationId ? (
              <input type="hidden" name="reservationId" value={initialValues.reservationId} />
            ) : null}
            <input type="hidden" name="actor" value="Reservations Desk" />

            <div className="grid gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Guest</p>
              <Input
                name="guestName"
                placeholder="Guest full name"
                defaultValue={initialValues?.guestName}
                required
              />
              <Input name="phone" placeholder="Phone number" defaultValue={initialValues?.phone} />
            </div>

            <div className="grid gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Stay</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1">
                  <p className="text-xs text-muted-foreground">Check-in</p>
                  <Input name="checkInDate" type="date" defaultValue={formDefaults.checkInDate} required />
                </div>
                <div className="grid gap-1">
                  <p className="text-xs text-muted-foreground">Check-out</p>
                  <Input name="checkOutDate" type="date" defaultValue={formDefaults.checkOutDate} required />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1">
                  <p className="text-xs text-muted-foreground">Adults</p>
                  <Input name="adults" type="number" min={1} defaultValue={formDefaults.adults} required />
                </div>
                <div className="grid gap-1">
                  <p className="text-xs text-muted-foreground">Children</p>
                  <Input name="children" type="number" min={0} defaultValue={formDefaults.children} required />
                </div>
              </div>
            </div>

            <div className="grid gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Booking</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1">
                  <p className="text-xs text-muted-foreground">Deposit</p>
                  <Select name="depositStatus" defaultValue={formDefaults.depositStatus}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Deposit Pending</SelectItem>
                      <SelectItem value="paid">Deposit Paid</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1">
                  <p className="text-xs text-muted-foreground">Source</p>
                  <Select name="source" defaultValue={formDefaults.source}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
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

          <SheetFooter className="border-t border-border/70">
            <SheetClose render={<Button type="button" variant="outline" />}>
              Cancel
            </SheetClose>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Saving..."
                : mode === "edit"
                  ? "Save Changes"
                  : "Save Reservation"}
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
): { blockingError?: string } {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  const checkInDate = String(formData.get("checkInDate") ?? "");
  const checkOutDate = String(formData.get("checkOutDate") ?? "");
  const phone = String(formData.get("phone") ?? "").trim();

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
    return {
      blockingError: `Possible duplicate: same phone overlaps reservation ${duplicate.reservationId}.`,
    };
  }

  let peakDemand = 0;
  for (
    let current = new Date(`${checkInDate}T00:00:00`);
    current < new Date(`${checkOutDate}T00:00:00`);
    current.setDate(current.getDate() + 1)
  ) {
    const year = current.getFullYear();
    const month = String(current.getMonth() + 1).padStart(2, "0");
    const day = String(current.getDate()).padStart(2, "0");
    const dateKey = `${year}-${month}-${day}`;

    const demand = existingRows.filter((row) => {
      if (row.reservationId === reservationId) return false;
      if (!isActiveStatus(row.status)) return false;
      return row.checkInDate <= dateKey && row.checkOutDate > dateKey;
    }).length;
    peakDemand = Math.max(peakDemand, demand + 1);
  }

  const gap = Math.max(0, peakDemand - operationalRoomCount);
  if (gap > 0) {
    return {
      blockingError: `Capacity exceeded by ${gap} room(s) for selected dates. Adjust dates or contact manager.`,
    };
  }

  return {};
}
