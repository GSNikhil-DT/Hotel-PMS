"use client";

import { Fragment, type ReactNode, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckIcon,
  ChevronLeftIcon,
  CrownIcon,
  Pencil,
  SearchIcon,
  ShieldAlertIcon,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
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
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { Guest, RoomType } from "@/lib/pms";
import { cn } from "@/lib/utils";

// ── Types ─────────────────────────────────────────────────────────────────────

type GuestBasic = Pick<Guest, "id" | "fullName" | "phone" | "isVip" | "isBlacklisted">;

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
  guests?: GuestBasic[];
  mode?: "create" | "edit";
  triggerLabel?: ReactNode;
  triggerVariant?: "default" | "outline" | "secondary" | "ghost";
  triggerSize?: "default" | "sm";
  initialValues?: ReservationFormDefaults;
};

// ── Constants ─────────────────────────────────────────────────────────────────

const TAX_RATE = 0.12;

const SOURCES = [
  { value: "walk_in",       label: "Walk-in" },
  { value: "phone",         label: "Phone" },
  { value: "direct",        label: "Direct / Website" },
  { value: "booking_com",   label: "Booking.com" },
  { value: "makemytrip",    label: "MakeMyTrip" },
  { value: "agoda",         label: "Agoda" },
  { value: "goibibo",       label: "Goibibo" },
  { value: "airbnb",        label: "Airbnb" },
  { value: "expedia",       label: "Expedia" },
  { value: "google_hotels", label: "Google Hotels" },
  { value: "ota_other",     label: "OTA (Other)" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function dateOnly(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function nightsBetween(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;
  const a = new Date(`${checkIn}T00:00:00Z`).getTime();
  const b = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

function formatInr(n: number): string {
  return "₹" + n.toLocaleString("en-IN");
}

function guestInitials(name: string): string {
  return name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

function sourceName(value: string): string {
  return SOURCES.find((s) => s.value === value)?.label ?? value;
}

// ── Step indicator ────────────────────────────────────────────────────────────

function StepIndicator({ step }: { step: number }) {
  const labels = ["Guest", "Stay", "Pricing", "Confirm"];
  return (
    <div className="flex items-center gap-1 mt-2">
      {labels.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const active = n === step;
        return (
          <Fragment key={n}>
            <div className="flex items-center gap-1">
              <div className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                done   ? "bg-emerald-600 text-white"
                : active ? "bg-blue-600 text-white"
                : "bg-muted text-muted-foreground/50",
              )}>
                {done ? <CheckIcon className="size-3" /> : n}
              </div>
              <span className={cn(
                "text-[11px] font-medium",
                active ? "text-foreground"
                : done  ? "text-emerald-600"
                : "text-muted-foreground/50",
              )}>
                {label}
              </span>
            </div>
            {i < labels.length - 1 && (
              <div className={cn("mx-0.5 h-px w-4 shrink-0", done ? "bg-emerald-400" : "bg-border")} />
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function CreateReservationSheet({
  action,
  existingRows,
  operationalRoomCount,
  roomTypes,
  rooms,
  guests = [],
  mode = "create",
  triggerLabel,
  triggerVariant = "default",
  triggerSize = "default",
  initialValues,
}: CreateReservationSheetProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const firstStep = mode === "edit" ? 2 : 1;
  const [step, setStep] = useState<1 | 2 | 3 | 4>(firstStep as 1 | 2 | 3 | 4);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Step 1 — Guest
  const [guestSearch, setGuestSearch] = useState("");
  const [selectedGuest, setSelectedGuest] = useState<GuestBasic | null>(null);
  const [newGuestName, setNewGuestName] = useState(initialValues?.guestName ?? "");
  const [newGuestPhone, setNewGuestPhone] = useState(initialValues?.phone ?? "");

  // Step 2 — Stay
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const [checkInDate, setCheckInDate] = useState(initialValues?.checkInDate ?? dateOnly(now));
  const [checkOutDate, setCheckOutDate] = useState(initialValues?.checkOutDate ?? dateOnly(tomorrow));
  const [roomTypeId, setRoomTypeId] = useState(initialValues?.roomTypeId ?? (roomTypes[0]?.id ?? ""));
  const [adults, setAdults] = useState(initialValues?.adults ?? 1);
  const [children, setChildren] = useState(initialValues?.children ?? 0);
  const [source, setSource] = useState(initialValues?.source ?? "walk_in");

  // Step 3 — Pricing
  const [rateOverride, setRateOverride] = useState(
    initialValues?.rateOverride != null ? String(initialValues.rateOverride) : "",
  );
  const [editingRate, setEditingRate] = useState(false);
  const [gstEnabled, setGstEnabled] = useState(true);
  const [depositStatus, setDepositStatus] = useState<"paid" | "pending">(
    initialValues?.depositStatus ?? "pending",
  );
  const [notes, setNotes] = useState(initialValues?.notes ?? "");

  // ── Derived values ──────────────────────────────────────────────────────────

  const effectiveName  = selectedGuest?.fullName ?? newGuestName;
  const effectivePhone = selectedGuest?.phone    ?? newGuestPhone;

  const selectedRoomType = roomTypes.find((rt) => rt.id === roomTypeId);
  const nights = nightsBetween(checkInDate, checkOutDate);
  const effectiveRate = rateOverride !== "" && Number(rateOverride) > 0
    ? Number(rateOverride)
    : (selectedRoomType?.baseRate ?? 0);
  const subtotal = effectiveRate * nights;
  const taxTotal = gstEnabled ? Math.round(subtotal * TAX_RATE) : 0;
  const total = subtotal + taxTotal;

  // Guest search
  const searchResults = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    if (q.length < 2) return [];
    return guests
      .filter((g) => (g.phone ?? "").includes(q))
      .slice(0, 6);
  }, [guests, guestSearch]);

  // Availability
  const availability = useMemo(() => {
    if (!roomTypeId || !checkInDate || !checkOutDate || checkOutDate <= checkInDate) return null;
    const totalOfType = rooms.filter(
      (r) => r.roomTypeId === roomTypeId && r.isActive
        && r.status !== "out_of_service" && r.status !== "out_of_order",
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

  // ── State reset ─────────────────────────────────────────────────────────────

  function resetState() {
    setStep(firstStep as 1 | 2 | 3 | 4);
    setGuestSearch("");
    setSelectedGuest(null);
    setNewGuestName(initialValues?.guestName ?? "");
    setNewGuestPhone(initialValues?.phone ?? "");
    const n = new Date(); const t = new Date(n); t.setDate(t.getDate() + 1);
    setCheckInDate(initialValues?.checkInDate ?? dateOnly(n));
    setCheckOutDate(initialValues?.checkOutDate ?? dateOnly(t));
    setRoomTypeId(initialValues?.roomTypeId ?? (roomTypes[0]?.id ?? ""));
    setAdults(initialValues?.adults ?? 1);
    setChildren(initialValues?.children ?? 0);
    setSource(initialValues?.source ?? "walk_in");
    setRateOverride(initialValues?.rateOverride != null ? String(initialValues.rateOverride) : "");
    setEditingRate(false);
    setGstEnabled(true);
    setDepositStatus(initialValues?.depositStatus ?? "pending");
    setNotes(initialValues?.notes ?? "");
    setErrorMessage(null);
    setIsSubmitting(false);
  }

  // ── Step validation ─────────────────────────────────────────────────────────

  function validateStep(): string | null {
    if (step === 1) {
      if (!effectiveName.trim() || effectiveName.trim().length < 2)
        return "Guest name is required (at least 2 characters).";
    }
    if (step === 2) {
      if (!checkInDate || !checkOutDate) return "Please select check-in and check-out dates.";
      if (checkOutDate <= checkInDate) return "Check-out must be after check-in.";
      if (nights < 1) return "Stay must be at least 1 night.";
      if (availability?.available === 0) return "No rooms of this type available for the selected dates.";
    }
    return null;
  }

  function handleNext() {
    setErrorMessage(null);
    const err = validateStep();
    if (err) { setErrorMessage(err); return; }
    setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
  }

  // ── Submit ──────────────────────────────────────────────────────────────────

  async function handleSubmit() {
    setErrorMessage(null);
    const formData = new FormData();
    if (initialValues?.reservationId) formData.set("reservationId", initialValues.reservationId);
    formData.set("guestName", effectiveName.trim());
    if (effectivePhone?.trim()) formData.set("phone", effectivePhone.trim());
    formData.set("roomTypeId", roomTypeId);
    formData.set("checkInDate", checkInDate);
    formData.set("checkOutDate", checkOutDate);
    formData.set("adults", String(adults));
    formData.set("children", String(children));
    formData.set("source", source);
    formData.set("depositStatus", depositStatus);
    formData.set("actor", "Reservations Desk");
    if (notes.trim()) formData.set("notes", notes.trim());
    if (rateOverride !== "" && Number(rateOverride) > 0) formData.set("rateOverride", rateOverride);

    const precheck = validateReservationBeforeSave(formData, existingRows, operationalRoomCount, rooms);
    if (precheck.blockingError) { setErrorMessage(precheck.blockingError); return; }

    setIsSubmitting(true);
    try {
      await action(formData);
      setOpen(false);
      router.refresh();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not save reservation.");
      setIsSubmitting(false);
    }
  }

  // ── Step renderers ──────────────────────────────────────────────────────────

  function renderStep1() {
    return (
      <div className="space-y-5">
        {/* Search */}
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Find Existing Guest
          </p>
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              type="tel"
              className="pl-9"
              placeholder="Search by phone number…"
              value={guestSearch}
              onChange={(e) => { setGuestSearch(e.target.value); setSelectedGuest(null); }}
              autoFocus
            />
          </div>

          {/* Results */}
          {searchResults.length > 0 && !selectedGuest && (
            <div className="rounded-lg border divide-y overflow-hidden">
              {searchResults.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => { setSelectedGuest(g); setGuestSearch(""); setErrorMessage(null); }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50 transition-colors text-left"
                >
                  <div className="size-8 rounded-full bg-slate-800 text-white text-[10px] font-bold flex items-center justify-center shrink-0 select-none">
                    {guestInitials(g.fullName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-medium truncate">{g.fullName}</span>
                      {g.isVip && <CrownIcon className="size-3 text-amber-500 shrink-0" />}
                      {g.isBlacklisted && <ShieldAlertIcon className="size-3 text-red-500 shrink-0" />}
                    </div>
                    {g.phone && (
                      <p className="text-[11px] text-muted-foreground">{g.phone}</p>
                    )}
                  </div>
                  <span className="text-xs text-blue-600 font-medium shrink-0">Select →</span>
                </button>
              ))}
            </div>
          )}

          {guestSearch.length >= 2 && searchResults.length === 0 && !selectedGuest && (
            <p className="text-xs text-muted-foreground">
              No match — fill in new guest details below.
            </p>
          )}
        </div>

        {/* Selected guest card */}
        {selectedGuest ? (
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Returning Guest
            </p>
            <div className="rounded-xl border bg-card p-4 flex items-center gap-3">
              <div className="size-10 rounded-full bg-slate-800 text-white text-sm font-bold flex items-center justify-center shrink-0 select-none">
                {guestInitials(selectedGuest.fullName)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-semibold">{selectedGuest.fullName}</span>
                  {selectedGuest.isVip && (
                    <Badge className="bg-amber-500 text-white border-amber-500 text-[10px] px-1.5 py-0">VIP</Badge>
                  )}
                  {selectedGuest.isBlacklisted && (
                    <Badge className="bg-red-600 text-white border-red-600 text-[10px] px-1.5 py-0">Blacklisted</Badge>
                  )}
                </div>
                {selectedGuest.phone && (
                  <p className="text-sm text-muted-foreground mt-0.5">{selectedGuest.phone}</p>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="shrink-0 text-muted-foreground text-xs"
                onClick={() => setSelectedGuest(null)}
              >
                Change
              </Button>
            </div>

            {selectedGuest.isBlacklisted && (
              <div className="flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 px-4 py-3">
                <ShieldAlertIcon className="size-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-700">Blacklisted Guest</p>
                  <p className="text-xs text-red-600 mt-0.5">
                    This guest is on the hotel blacklist. Proceed with manager approval only.
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Divider */}
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <Separator />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">New Guest</span>
              </div>
            </div>

            {/* New guest fields */}
            <div className="space-y-2">
              <Input
                placeholder="Full name *"
                value={newGuestName}
                onChange={(e) => setNewGuestName(e.target.value)}
              />
              <Input
                placeholder="Phone number"
                type="tel"
                value={newGuestPhone}
                onChange={(e) => setNewGuestPhone(e.target.value)}
              />
            </div>
          </>
        )}
      </div>
    );
  }

  function renderStep2() {
    return (
      <div className="space-y-5">
        {/* Room type */}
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
                  Sold out for these dates — no rooms available.
                </p>
              ) : availability.available === 1 ? (
                <p className="text-xs font-medium text-amber-600">
                  Last room available for these dates.
                </p>
              ) : (
                <p className="text-xs text-emerald-700">
                  {availability.available} of {availability.total} room{availability.total !== 1 ? "s" : ""} available.
                </p>
              )
            )}
          </div>
        )}

        {/* Dates */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Stay Dates</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Check-in</p>
              <Input
                type="date"
                value={checkInDate}
                onChange={(e) => setCheckInDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Check-out</p>
              <Input
                type="date"
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                required
              />
            </div>
          </div>
          {nights > 0 && (
            <p className="text-xs text-muted-foreground tabular-nums">
              {nights} night{nights !== 1 ? "s" : ""}
            </p>
          )}
        </div>

        {/* Occupancy */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Occupancy</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Adults</p>
              <div className="flex items-center gap-3">
                <Button
                  type="button" variant="outline" size="icon-sm"
                  onClick={() => setAdults((a) => Math.max(1, a - 1))}
                >−</Button>
                <span className="w-8 text-center font-semibold tabular-nums">{adults}</span>
                <Button
                  type="button" variant="outline" size="icon-sm"
                  onClick={() => setAdults((a) => Math.min(20, a + 1))}
                >+</Button>
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Children</p>
              <div className="flex items-center gap-3">
                <Button
                  type="button" variant="outline" size="icon-sm"
                  onClick={() => setChildren((c) => Math.max(0, c - 1))}
                >−</Button>
                <span className="w-8 text-center font-semibold tabular-nums">{children}</span>
                <Button
                  type="button" variant="outline" size="icon-sm"
                  onClick={() => setChildren((c) => Math.min(20, c + 1))}
                >+</Button>
              </div>
            </div>
          </div>
        </div>

        {/* Source */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Source</p>
          <Select value={source} onValueChange={(v) => v && setSource(v)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SOURCES.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    );
  }

  function renderStep3() {
    const isOverriding = rateOverride !== "" && Number(rateOverride) > 0;

    return (
      <div className="space-y-5">

        {/* Rate card */}
        {selectedRoomType && (
          <div className="rounded-xl border bg-card overflow-hidden">
            {/* Rate row */}
            <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Nightly Rate
                </p>
                <div className="flex items-baseline gap-2">
                  {isOverriding ? (
                    <>
                      <span className="text-lg font-bold tabular-nums">{formatInr(effectiveRate)}</span>
                      <span className="text-sm line-through text-muted-foreground/60 tabular-nums">
                        {formatInr(selectedRoomType.baseRate)}
                      </span>
                      <span className="text-[11px] text-amber-600 font-semibold">overridden</span>
                    </>
                  ) : (
                    <span className="text-lg font-bold tabular-nums">{formatInr(selectedRoomType.baseRate)}</span>
                  )}
                  <span className="text-xs text-muted-foreground">/night</span>
                </div>
              </div>

              {editingRate ? (
                <div className="flex items-center gap-1.5">
                  <Input
                    autoFocus
                    type="number"
                    min={1}
                    step={1}
                    value={rateOverride}
                    onChange={(e) => setRateOverride(e.target.value)}
                    placeholder={String(selectedRoomType.baseRate)}
                    className="h-8 w-28 text-right tabular-nums text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setEditingRate(false)}
                    className="flex items-center justify-center size-8 rounded-lg border bg-muted/40 hover:bg-muted transition-colors shrink-0"
                  >
                    <CheckIcon className="size-3.5 text-emerald-600" />
                  </button>
                  {isOverriding && (
                    <button
                      type="button"
                      onClick={() => { setRateOverride(""); setEditingRate(false); }}
                      className="flex items-center justify-center size-8 rounded-lg border bg-muted/40 hover:bg-muted transition-colors shrink-0"
                    >
                      <X className="size-3.5 text-muted-foreground" />
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingRate(true)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors shrink-0",
                    isOverriding
                      ? "border-amber-400 bg-amber-50 text-amber-700 hover:bg-amber-100"
                      : "border-border bg-muted/30 text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Pencil className="size-3" />
                  {isOverriding ? "Edit override" : "Override"}
                </button>
              )}
            </div>

            <Separator />

            {/* Bill breakdown */}
            <div className="px-4 py-3 space-y-2.5">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground tabular-nums">
                  {formatInr(effectiveRate)} × {nights} night{nights !== 1 ? "s" : ""}
                </span>
                <span className="font-medium tabular-nums">{formatInr(subtotal)}</span>
              </div>

              {/* GST row with toggle */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={gstEnabled}
                    onClick={() => setGstEnabled((v) => !v)}
                    className={cn(
                      "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none",
                      gstEnabled ? "bg-blue-600" : "bg-muted-foreground/30",
                    )}
                  >
                    <span
                      className={cn(
                        "pointer-events-none inline-block size-4 rounded-full bg-white shadow-sm transition-transform",
                        gstEnabled ? "translate-x-4" : "translate-x-0",
                      )}
                    />
                  </button>
                  <span className={cn("text-sm transition-colors", gstEnabled ? "text-foreground" : "text-muted-foreground/50")}>
                    GST
                    <span className={cn("ml-1.5 text-xs", gstEnabled ? "text-muted-foreground" : "text-muted-foreground/40")}>
                      12%
                    </span>
                  </span>
                </div>
                <span className={cn("text-sm tabular-nums font-medium transition-colors", gstEnabled ? "" : "text-muted-foreground/40 line-through")}>
                  {formatInr(Math.round(subtotal * TAX_RATE))}
                </span>
              </div>

              <Separator />

              <div className="flex justify-between items-baseline">
                <span className="text-sm font-semibold">Total</span>
                <span className="text-xl font-extrabold tabular-nums tracking-tight">{formatInr(total)}</span>
              </div>
            </div>
          </div>
        )}

        {/* Deposit status */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Deposit</p>
          <div className="grid grid-cols-2 gap-2">
            {(["pending", "paid"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setDepositStatus(status)}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-medium transition-colors",
                  depositStatus === status
                    ? status === "paid"
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-amber-500 bg-amber-500 text-white"
                    : "border-border text-muted-foreground hover:bg-muted/40",
                )}
              >
                {status === "paid" ? "Paid" : "Pending"}
              </button>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes</p>
          <Input
            placeholder="Special requests, notes… (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </div>
    );
  }

  function renderStep4() {
    const summaryRow = (label: string, value: ReactNode) => (
      <div className="flex items-start justify-between gap-3 text-sm">
        <span className="text-muted-foreground shrink-0">{label}</span>
        <span className="text-right font-medium">{value}</span>
      </div>
    );

    return (
      <div className="space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Review & Confirm</p>

        {/* Guest */}
        <div className="rounded-xl border bg-card px-4 py-3 space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Guest</p>
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-full bg-slate-800 text-white text-[11px] font-bold flex items-center justify-center shrink-0 select-none">
              {guestInitials(effectiveName)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold">{effectiveName}</span>
                {selectedGuest?.isVip && (
                  <Badge className="bg-amber-500 text-white border-amber-500 text-[10px] px-1.5 py-0">VIP</Badge>
                )}
                {selectedGuest?.isBlacklisted && (
                  <Badge className="bg-red-600 text-white border-red-600 text-[10px] px-1.5 py-0">Blacklisted</Badge>
                )}
              </div>
              {effectivePhone && (
                <p className="text-sm text-muted-foreground mt-0.5">{effectivePhone}</p>
              )}
            </div>
          </div>
        </div>

        {/* Stay */}
        <div className="rounded-xl border bg-card px-4 py-3 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Stay</p>
          {summaryRow("Room type", selectedRoomType?.name ?? "—")}
          {summaryRow(
            "Dates",
            <span className="tabular-nums">{checkInDate} → {checkOutDate}</span>,
          )}
          {summaryRow("Duration", `${nights} night${nights !== 1 ? "s" : ""}`)}
          {summaryRow(
            "Guests",
            `${adults} adult${adults !== 1 ? "s" : ""}${children > 0 ? `, ${children} child${children !== 1 ? "ren" : ""}` : ""}`,
          )}
          {summaryRow("Source", sourceName(source))}
        </div>

        {/* Bill */}
        <div className="rounded-xl border bg-card px-4 py-3 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Bill</p>
          {summaryRow(
            `Room (${nights}n × ${formatInr(effectiveRate)})`,
            formatInr(subtotal),
          )}
          {gstEnabled
            ? summaryRow("GST (12%)", formatInr(taxTotal))
            : summaryRow("GST", <span className="text-muted-foreground/50 text-xs">Excluded</span>)
          }
          <Separator />
          <div className="flex justify-between font-bold text-sm">
            <span>Total</span>
            <span>{formatInr(total)}</span>
          </div>
          {summaryRow(
            "Deposit",
            <span className={cn("font-semibold", depositStatus === "paid" ? "text-emerald-600" : "text-amber-600")}>
              {depositStatus === "paid" ? "Paid" : "Pending"}
            </span>,
          )}
        </div>

        {/* Notes */}
        {notes.trim() && (
          <div className="rounded-xl border bg-card px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Notes</p>
            <p className="text-sm text-muted-foreground">{notes}</p>
          </div>
        )}
      </div>
    );
  }

  // ── Footer logic ────────────────────────────────────────────────────────────

  const isFirstStep = step === firstStep;
  const isLastStep = step === 4;

  // ── Render ──────────────────────────────────────────────────────────────────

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

      <SheetContent side="right" className="w-full sm:max-w-xl flex flex-col gap-0 p-0">
        <SheetHeader className="px-5 pt-5 pb-4 border-b">
          <SheetTitle>{mode === "edit" ? "Edit Reservation" : "New Reservation"}</SheetTitle>
          {mode === "create" && <StepIndicator step={step} />}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
          {step === 3 && renderStep3()}
          {step === 4 && renderStep4()}
          {errorMessage && (
            <p className="mt-4 text-xs text-destructive">{errorMessage}</p>
          )}
        </div>

        <SheetFooter className="border-t px-5 py-4 gap-2">
          {isFirstStep ? (
            <SheetClose render={<Button type="button" variant="outline" className="flex-1 sm:flex-none" />}>
              Cancel
            </SheetClose>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => { setErrorMessage(null); setStep((s) => (s - 1) as 1 | 2 | 3 | 4); }}
            >
              <ChevronLeftIcon className="size-4 mr-1" /> Back
            </Button>
          )}

          {isLastStep ? (
            <Button
              type="button"
              className="flex-1"
              disabled={isSubmitting}
              onClick={handleSubmit}
            >
              {isSubmitting
                ? "Saving…"
                : mode === "edit"
                ? "Save Changes"
                : "Confirm Booking"}
            </Button>
          ) : (
            <Button type="button" className="flex-1" onClick={handleNext}>
              Next
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

// ── Validation helpers ────────────────────────────────────────────────────────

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
  const checkInDate   = String(formData.get("checkInDate") ?? "");
  const checkOutDate  = String(formData.get("checkOutDate") ?? "");
  const phone         = String(formData.get("phone") ?? "").trim();
  const roomTypeId    = String(formData.get("roomTypeId") ?? "").trim() || null;

  if (checkOutDate <= checkInDate) {
    return { blockingError: "Check-out date must be after check-in date." };
  }

  const duplicate = phone
    ? existingRows.find((row) => {
        if (row.reservationId === reservationId) return false;
        if (!row.phone || row.phone.trim() !== phone) return false;
        return overlaps(checkInDate, checkOutDate, row.checkInDate, row.checkOutDate);
      })
    : undefined;
  if (duplicate) {
    return { blockingError: `Possible duplicate: same phone overlaps reservation ${duplicate.reservationId}.` };
  }

  if (roomTypeId) {
    const totalOfType = rooms.filter(
      (r) => r.roomTypeId === roomTypeId && r.isActive
        && r.status !== "out_of_service" && r.status !== "out_of_order",
    ).length;
    let peakBooked = 0;
    for (
      let cur = new Date(`${checkInDate}T00:00:00`);
      cur < new Date(`${checkOutDate}T00:00:00`);
      cur.setDate(cur.getDate() + 1)
    ) {
      const dateKey = cur.toISOString().slice(0, 10);
      const booked = existingRows.filter((row) => {
        if (row.reservationId === reservationId) return false;
        if (!isActiveStatus(row.status) || row.roomTypeId !== roomTypeId) return false;
        return row.checkInDate <= dateKey && row.checkOutDate > dateKey;
      }).length;
      peakBooked = Math.max(peakBooked, booked);
    }
    if (peakBooked >= totalOfType) {
      return { blockingError: "This room type is sold out for the selected dates." };
    }
  }

  let peakDemand = 0;
  for (
    let cur = new Date(`${checkInDate}T00:00:00`);
    cur < new Date(`${checkOutDate}T00:00:00`);
    cur.setDate(cur.getDate() + 1)
  ) {
    const dateKey = cur.toISOString().slice(0, 10);
    const demand = existingRows.filter((row) => {
      if (row.reservationId === reservationId || !isActiveStatus(row.status)) return false;
      return row.checkInDate <= dateKey && row.checkOutDate > dateKey;
    }).length;
    peakDemand = Math.max(peakDemand, demand + 1);
  }

  if (peakDemand > operationalRoomCount) {
    return { blockingError: `Hotel capacity exceeded by ${peakDemand - operationalRoomCount} room(s) for selected dates.` };
  }

  return {};
}
