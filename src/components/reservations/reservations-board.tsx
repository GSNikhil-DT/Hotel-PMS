"use client";

import { type ComponentType, startTransition, useEffect, useMemo, useOptimistic, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, BadgeCheck, Ban, CalendarRange, Crown, LogOut, Pencil, RotateCcw, Search, ShieldAlert, UserX, Users, X } from "lucide-react";
import { toast } from "sonner";

import { CreateReservationSheet } from "@/components/forms/create-reservation-sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  type DepositStatus,
  type Guest,
  type ReservationAuditEvent,
  type ReservationRow,
  type ReservationStatus,
  type RoomStatus,
  type RoomType,
} from "@/lib/pms";
import { formatInr, titleFromStatus } from "@/lib/pms/format";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Optimistic update types & reducer
// ---------------------------------------------------------------------------

type OptimisticUpdate =
  | { type: "cancel"; reservationId: string }
  | { type: "reinstate"; reservationId: string }
  | { type: "deposit_paid"; reservationId: string }
  | { type: "no_show"; reservationId: string }
  | { type: "bulk_no_show"; reservationIds: string[] }
  | {
      type: "update";
      reservationId: string;
      guestName: string;
      phone?: string;
      depositStatus: DepositStatus;
      source: string;
      checkInDate: string;
      checkOutDate: string;
      adults: number;
      children: number;
      notes?: string;
    };

function reservationReducer(rows: ReservationRow[], update: OptimisticUpdate): ReservationRow[] {
  switch (update.type) {
    case "cancel":
      return rows.map((r) =>
        r.reservation.id === update.reservationId
          ? { ...r, reservation: { ...r.reservation, status: "cancelled" as const } }
          : r,
      );
    case "reinstate":
      return rows.map((r) =>
        r.reservation.id === update.reservationId
          ? { ...r, reservation: { ...r.reservation, status: "confirmed" as const } }
          : r,
      );
    case "deposit_paid":
      return rows.map((r) =>
        r.reservation.id === update.reservationId
          ? { ...r, reservation: { ...r.reservation, depositStatus: "paid" as const } }
          : r,
      );
    case "no_show":
      return rows.map((r) =>
        r.reservation.id === update.reservationId
          ? { ...r, reservation: { ...r.reservation, status: "no_show" as const } }
          : r,
      );
    case "bulk_no_show":
      return rows.map((r) =>
        update.reservationIds.includes(r.reservation.id)
          ? { ...r, reservation: { ...r.reservation, status: "no_show" as const } }
          : r,
      );
    case "update":
      return rows.map((r) =>
        r.reservation.id === update.reservationId
          ? {
              ...r,
              guest: { ...r.guest, fullName: update.guestName, phone: update.phone },
              reservation: {
                ...r.reservation,
                depositStatus: update.depositStatus,
                source: update.source,
                checkInDate: update.checkInDate,
                checkOutDate: update.checkOutDate,
                adults: update.adults,
                children: update.children,
                notes: update.notes,
              },
            }
          : r,
      );
  }
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type GuestBasic = Pick<Guest, "id" | "fullName" | "phone" | "isVip" | "isBlacklisted">;

type ReservationsBoardProps = {
  rows: ReservationRow[];
  rooms: Array<{ status: RoomStatus; isActive: boolean; roomTypeId: string }>;
  roomTypes: RoomType[];
  guests: GuestBasic[];
  checkOutsToday: number;
  reservationAudits: Array<{ reservationId: string; events: ReservationAuditEvent[] }>;
  createReservationAction: (formData: FormData) => void | Promise<void>;
  updateReservationAction: (formData: FormData) => void | Promise<void>;
  cancelReservationAction: (formData: FormData) => void | Promise<void>;
  reinstateReservationAction: (formData: FormData) => void | Promise<void>;
  markDepositPaidAction: (formData: FormData) => void | Promise<void>;
  markReservationNoShowAction: (formData: FormData) => void | Promise<void>;
  bulkMarkNoShowAction: (formData: FormData) => Promise<{ updated: number }>;
  sendReservationConfirmationsAction: (formData: FormData) => Promise<{ sent: number }>;
};

type DateFilter = "all" | "today" | "tomorrow" | "week";
type StatusFilter = "all" | ReservationStatus;
type SortMode = "check_in_asc" | "check_in_desc";

const DATE_FILTERS: Array<{ key: DateFilter; label: string }> = [
  { key: "today", label: "Today" },
  { key: "tomorrow", label: "Tomorrow" },
  { key: "week", label: "This Week" },
  { key: "all", label: "All" },
];

const PAGE_SIZE = 12;

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function ReservationsBoard({
  rows,
  rooms,
  roomTypes,
  guests,
  checkOutsToday,
  reservationAudits,
  createReservationAction,
  updateReservationAction,
  cancelReservationAction,
  reinstateReservationAction,
  markDepositPaidAction,
  markReservationNoShowAction,
  bulkMarkNoShowAction,
  sendReservationConfirmationsAction,
}: ReservationsBoardProps) {
  const router = useRouter();
  const [optimisticRows, updateOptimistic] = useOptimistic(rows, reservationReducer);

  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilter>("today");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sortMode, setSortMode] = useState<SortMode>("check_in_asc");
  const [page, setPage] = useState(1);
  const [selectedReservationId, setSelectedReservationId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    type: "cancel" | "no_show" | "bulk_no_show";
    reservationId?: string;
    guestName?: string;
    count?: number;
  } | null>(null);

  const today = dateOnly(new Date());
  const tomorrow = dateOnly(addDays(new Date(), 1));
  const weekEnd = dateOnly(addDays(new Date(), 6));

  // -------------------------------------------------------------------------
  // Action handlers — optimistic update fires instantly, server syncs after
  // -------------------------------------------------------------------------

  const runMutation = (
    optimisticUpdate: OptimisticUpdate,
    serverAction: () => void | Promise<void>,
    successMessage: string,
  ) => {
    startTransition(async () => {
      updateOptimistic(optimisticUpdate);
      try {
        await serverAction();
        toast.success(successMessage);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Action failed.");
      }
      router.refresh();
    });
  };

  // These open the confirmation dialog instead of firing directly
  const handleCancelRequest = (reservationId: string, guestName: string) => {
    setConfirmDialog({ type: "cancel", reservationId, guestName });
  };

  const handleNoShowRequest = (reservationId: string, guestName: string) => {
    setConfirmDialog({ type: "no_show", reservationId, guestName });
  };

  const handleBulkNoShowRequest = () => {
    if (selectedIds.length === 0) return;
    setConfirmDialog({ type: "bulk_no_show", count: selectedIds.length });
  };

  // Confirmed actions — called after user approves the dialog
  const handleCancelConfirmed = (reservationId: string) => {
    const fd = new FormData();
    fd.set("reservationId", reservationId);
    runMutation({ type: "cancel", reservationId }, () => cancelReservationAction(fd), "Reservation cancelled.");
  };

  const handleNoShowConfirmed = (reservationId: string) => {
    const fd = new FormData();
    fd.set("reservationId", reservationId);
    runMutation({ type: "no_show", reservationId }, () => markReservationNoShowAction(fd), "Marked as no-show.");
  };

  const handleBulkNoShowConfirmed = () => {
    const ids = [...selectedIds];
    const fd = new FormData();
    fd.set("reservationIds", ids.join(","));
    startTransition(async () => {
      updateOptimistic({ type: "bulk_no_show", reservationIds: ids });
      try {
        const result = await bulkMarkNoShowAction(fd);
        toast.success(`Marked ${result.updated} reservation(s) as no-show.`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Bulk action failed.");
      }
      setSelectedIds([]);
      router.refresh();
    });
  };

  const handleReinstate = (reservationId: string) => {
    const fd = new FormData();
    fd.set("reservationId", reservationId);
    runMutation({ type: "reinstate", reservationId }, () => reinstateReservationAction(fd), "Reservation reinstated.");
  };

  const handleDepositPaid = (reservationId: string) => {
    const fd = new FormData();
    fd.set("reservationId", reservationId);
    runMutation({ type: "deposit_paid", reservationId }, () => markDepositPaidAction(fd), "Deposit marked as paid.");
  };

  const handleUpdateReservation = (formData: FormData) => {
    const reservationId = String(formData.get("reservationId") ?? "").trim();
    if (!reservationId) return updateReservationAction(formData);
    startTransition(async () => {
      updateOptimistic({
        type: "update",
        reservationId,
        guestName: String(formData.get("guestName") ?? "").trim(),
        phone: String(formData.get("phone") ?? "").trim() || undefined,
        depositStatus: String(formData.get("depositStatus") ?? "pending") as DepositStatus,
        source: String(formData.get("source") ?? "").trim(),
        checkInDate: String(formData.get("checkInDate") ?? ""),
        checkOutDate: String(formData.get("checkOutDate") ?? ""),
        adults: Number(formData.get("adults") ?? 1),
        children: Number(formData.get("children") ?? 0),
        notes: String(formData.get("notes") ?? "").trim() || undefined,
      });
      try {
        await updateReservationAction(formData);
        toast.success("Reservation updated.");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not update reservation.");
      }
      router.refresh();
    });
  };

  const handleCreateReservation = async (formData: FormData) => {
    await createReservationAction(formData);
    toast.success("Reservation created.");
  };

  const handleSendConfirmations = () => {
    if (selectedIds.length === 0) return;
    const fd = new FormData();
    fd.set("reservationIds", selectedIds.join(","));
    startTransition(async () => {
      try {
        const result = await sendReservationConfirmationsAction(fd);
        toast.success(`Confirmations queued for ${result.sent} reservation(s).`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not send confirmations.");
      }
      router.refresh();
    });
  };

  // -------------------------------------------------------------------------
  // Derived state — all computed from optimisticRows so KPIs update instantly
  // -------------------------------------------------------------------------

  const reservationAuditMap = useMemo(
    () => new Map(reservationAudits.map((item) => [item.reservationId, item.events])),
    [reservationAudits],
  );

  const capacity = useMemo(() => {
    const dirtyRooms = rooms.filter((room) => room.status === "dirty").length;
    const outOfServiceRooms = rooms.filter((room) => !room.isActive).length;
    // Operational = active rooms that are not out of service/order
    const operationalRooms = rooms.filter(
      (room) => room.isActive && room.status !== "out_of_order" && room.status !== "out_of_service",
    ).length;

    const todayDemand = optimisticRows.filter(
      (row) =>
        (row.reservation.status === "confirmed" || row.reservation.status === "checked_in") &&
        row.reservation.checkInDate <= today &&
        row.reservation.checkOutDate > today,
    ).length;

    const confirmedToday = optimisticRows.filter(
      (row) => row.reservation.status === "confirmed" && row.reservation.checkInDate === today,
    ).length;

    return {
      availableRooms: Math.max(0, operationalRooms - todayDemand),
      dirtyRooms,
      outOfServiceRooms,
      operationalRooms,
      confirmedToday,
      overbookedBy: Math.max(0, todayDemand - operationalRooms),
    };
  }, [rooms, optimisticRows, today]);

  const sourceOptions = useMemo(() => {
    const set = new Set(optimisticRows.map((row) => row.reservation.source));
    return ["all", ...Array.from(set).sort()];
  }, [optimisticRows]);

  const filteredRows = useMemo(() => {
    const queryNormalized = query.trim().toLowerCase();

    return [...optimisticRows]
      .filter((row) => {
        if (statusFilter !== "all" && row.reservation.status !== statusFilter) return false;
        if (sourceFilter !== "all" && row.reservation.source !== sourceFilter) return false;
        if (!matchesDateFilter(row.reservation.checkInDate, dateFilter, today, tomorrow, weekEnd)) return false;
        if (!queryNormalized) return true;
        return [row.guest.fullName, row.guest.phone ?? "", row.reservation.id]
          .map((s) => s.toLowerCase())
          .some((s) => s.includes(queryNormalized));
      })
      .sort((a, b) =>
        sortMode === "check_in_desc"
          ? b.reservation.checkInDate.localeCompare(a.reservation.checkInDate)
          : a.reservation.checkInDate.localeCompare(b.reservation.checkInDate),
      );
  }, [dateFilter, query, optimisticRows, sortMode, sourceFilter, statusFilter, today, tomorrow, weekEnd]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const selectedRow = useMemo(
    () => (selectedReservationId ? optimisticRows.find((r) => r.reservation.id === selectedReservationId) ?? null : null),
    [optimisticRows, selectedReservationId],
  );

  const selectedAudit = useMemo(
    () => (selectedReservationId ? reservationAuditMap.get(selectedReservationId) ?? [] : []),
    [reservationAuditMap, selectedReservationId],
  );

  const validationRows = useMemo(
    () =>
      optimisticRows.map((row) => ({
        reservationId: row.reservation.id,
        phone: row.guest.phone,
        status: row.reservation.status,
        checkInDate: row.reservation.checkInDate,
        checkOutDate: row.reservation.checkOutDate,
        roomTypeId: row.reservation.roomTypeId,
      })),
    [optimisticRows],
  );

  const selectedIdsSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {DATE_FILTERS.map((item) => (
            <Button
              key={item.key}
              type="button"
              size="sm"
              variant={dateFilter === item.key ? "default" : "outline"}
              onClick={() => { setDateFilter(item.key); setPage(1); }}
            >
              {item.label}
            </Button>
          ))}
        </div>
        <CreateReservationSheet
          action={handleCreateReservation}
          existingRows={validationRows}
          operationalRoomCount={capacity.operationalRooms}
          roomTypes={roomTypes}
          rooms={rooms}
          guests={guests}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard icon={Users} label="Rooms Available" value={String(capacity.availableRooms)} color="blue" />
        <KpiCard icon={CalendarRange} label="Arrivals Today" value={String(capacity.confirmedToday)} color="violet" />
        <KpiCard icon={LogOut} label="Check-outs Today" value={String(checkOutsToday)} color="amber" />
        <KpiCard icon={AlertTriangle} label="Overbooked By" value={String(capacity.overbookedBy)} color="green" warn />
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Reservation Workbench</CardTitle>
            <span className="text-xs text-muted-foreground">
              {filteredRows.length} result{filteredRows.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="grid gap-2 lg:grid-cols-12">
            <div className="relative lg:col-span-4">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => { setQuery(event.target.value); setPage(1); }}
                className="pl-8"
                placeholder="Search by guest, phone, booking ID"
              />
            </div>

            <div className="lg:col-span-2">
              <Select value={statusFilter} onValueChange={(v) => { setStatusFilter((v ?? "all") as StatusFilter); setPage(1); }}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="checked_in">Checked In</SelectItem>
                  <SelectItem value="checked_out">Checked Out</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                  <SelectItem value="no_show">No-show</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="lg:col-span-2">
              <Select value={sourceFilter} onValueChange={(v) => { setSourceFilter(v ?? "all"); setPage(1); }}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {sourceOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option === "all" ? "All Sources" : titleFromStatus(option)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="lg:col-span-2">
              <Select value={sortMode} onValueChange={(v) => { setSortMode((v ?? "check_in_asc") as SortMode); setPage(1); }}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="check_in_asc">Check-in: Earliest</SelectItem>
                  <SelectItem value="check_in_desc">Check-in: Latest</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              variant="ghost"
              className="justify-start lg:col-span-2"
              onClick={() => { setQuery(""); setDateFilter("today"); setStatusFilter("all"); setSourceFilter("all"); setSortMode("check_in_asc"); setPage(1); }}
            >
              Reset
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" disabled={selectedIds.length === 0} onClick={handleSendConfirmations}>
              Send Confirmations
            </Button>
          </div>
        </CardHeader>

        <Separator />

        <CardContent className="space-y-3 pt-4">
          <div className="overflow-x-auto rounded-lg border border-border/70">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow>
                  <TableHead className="w-10" />
                  <TableHead>Guest</TableHead>
                  <TableHead>Stay</TableHead>
                  <TableHead>Room Type</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Deposit</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead className="w-24 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">
                      No reservations match these filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  pageRows.map((row) => (
                    <TableRow
                      key={row.reservation.id}
                      className="cursor-pointer hover:bg-muted/40"
                      onClick={() => setSelectedReservationId(row.reservation.id)}
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          className="h-4 w-4 cursor-pointer rounded border-border"
                          checked={selectedIdsSet.has(row.reservation.id)}
                          onChange={(e) => {
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, row.reservation.id]
                                : prev.filter((id) => id !== row.reservation.id),
                            );
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <GuestAvatar name={row.guest.fullName} />
                          <div>
                            <div className="flex items-center gap-1.5 leading-tight">
                              <p className="font-medium">{row.guest.fullName}</p>
                              {row.guest.isVip && <Crown className="size-3 text-amber-500 shrink-0" />}
                              {row.guest.isBlacklisted && <ShieldAlert className="size-3 text-destructive shrink-0" />}
                            </div>
                            <p className="text-xs text-muted-foreground">{row.guest.phone ?? "No phone"}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm">{formatDate(row.reservation.checkInDate)} → {formatDate(row.reservation.checkOutDate)}</p>
                        <p className="text-xs text-muted-foreground">
                          {nightCount(row.reservation.checkInDate, row.reservation.checkOutDate)} night{nightCount(row.reservation.checkInDate, row.reservation.checkOutDate) !== 1 ? "s" : ""}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {row.roomType?.name ?? "—"}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm">{titleFromStatus(row.reservation.source)}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusBadgeClass(row.reservation.status)}>
                          {titleFromStatus(row.reservation.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={depositBadgeClass(row.reservation.depositStatus)}>
                          {titleFromStatus(row.reservation.depositStatus)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm font-medium tabular-nums">
                        {row.folio ? formatInr(row.folio.total) : "—"}
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          {row.reservation.status === "confirmed" && (
                            <>
                              <Tooltip>
                                <TooltipTrigger render={<span className="inline-flex" />}>
                                  <CreateReservationSheet
                                    mode="edit"
                                    triggerLabel={<Pencil className="h-3.5 w-3.5" />}
                                    triggerVariant="ghost"
                                    triggerSize="sm"
                                    action={handleUpdateReservation}
                                    existingRows={validationRows}
                                    operationalRoomCount={capacity.operationalRooms}
                                    roomTypes={roomTypes}
                                    rooms={rooms}
                                    guests={guests}
                                    initialValues={{
                                      reservationId: row.reservation.id,
                                      guestName: row.guest.fullName,
                                      phone: row.guest.phone,
                                      depositStatus: row.reservation.depositStatus,
                                      source: row.reservation.source,
                                      checkInDate: row.reservation.checkInDate,
                                      checkOutDate: row.reservation.checkOutDate,
                                      adults: row.reservation.adults,
                                      children: row.reservation.children,
                                      notes: row.reservation.notes,
                                      roomTypeId: row.reservation.roomTypeId,
                                      rateOverride: row.reservation.rateOverride,
                                    }}
                                  />
                                </TooltipTrigger>
                                <TooltipContent>Edit</TooltipContent>
                              </Tooltip>
                              {row.reservation.depositStatus === "pending" && (
                                <ActionButton
                                  icon={BadgeCheck}
                                  tooltip="Mark deposit paid"
                                  iconClassName="text-amber-600"
                                  onClick={() => handleDepositPaid(row.reservation.id)}
                                />
                              )}
                              <ActionButton
                                icon={Ban}
                                tooltip="Cancel"
                                onClick={() => handleCancelRequest(row.reservation.id, row.guest.fullName)}
                              />
                              <ActionButton
                                icon={UserX}
                                tooltip="No-show"
                                onClick={() => handleNoShowRequest(row.reservation.id, row.guest.fullName)}
                              />
                            </>
                          )}
                          {row.reservation.status === "cancelled" && (
                            <ActionButton
                              icon={RotateCcw}
                              tooltip="Reinstate booking"
                              iconClassName="text-emerald-600"
                              onClick={() => handleReinstate(row.reservation.id)}
                            />
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Page {currentPage} of {totalPages}</p>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setPage((v) => Math.max(v - 1, 1))} disabled={currentPage <= 1}>
                Prev
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setPage((v) => Math.min(v + 1, totalPages))} disabled={currentPage >= totalPages}>
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Confirmation dialogs */}
      <AlertDialog open={!!confirmDialog} onOpenChange={(open) => { if (!open) setConfirmDialog(null); }} disablePointerDismissal={false}>
        <AlertDialogContent>
          <button
            type="button"
            className="absolute top-3.5 right-3.5 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={() => setConfirmDialog(null)}
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </button>

          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmDialog?.type === "cancel" && "Cancel reservation?"}
              {confirmDialog?.type === "no_show" && "Mark as no-show?"}
              {confirmDialog?.type === "bulk_no_show" && "Mark as no-show?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDialog?.type === "cancel" &&
                `This will cancel ${confirmDialog.guestName}'s reservation. You can reinstate it later if needed.`}
              {confirmDialog?.type === "no_show" &&
                `Mark ${confirmDialog.guestName} as no-show. This cannot be easily undone.`}
              {confirmDialog?.type === "bulk_no_show" &&
                `You are about to mark ${confirmDialog.count} reservation(s) as no-show. This affects multiple records.`}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (!confirmDialog) return;
                if (confirmDialog.type === "cancel" && confirmDialog.reservationId) {
                  handleCancelConfirmed(confirmDialog.reservationId);
                } else if (confirmDialog.type === "no_show" && confirmDialog.reservationId) {
                  handleNoShowConfirmed(confirmDialog.reservationId);
                } else if (confirmDialog.type === "bulk_no_show") {
                  handleBulkNoShowConfirmed();
                }
                setConfirmDialog(null);
              }}
            >
              {confirmDialog?.type === "cancel" && "Cancel Reservation"}
              {confirmDialog?.type === "no_show" && "Mark No-show"}
              {confirmDialog?.type === "bulk_no_show" && `Mark ${confirmDialog?.count} as No-show`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Sheet open={!!selectedRow} onOpenChange={(open) => { if (!open) setSelectedReservationId(null); }}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
          {selectedRow && (
            <>
              <SheetHeader>
                <SheetTitle>{selectedRow.guest.fullName}</SheetTitle>
                <SheetDescription>
                  {selectedRow.reservation.id} • {titleFromStatus(selectedRow.reservation.status)}
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-4 px-4 pb-6">
                <DetailBlock label="Phone" value={selectedRow.guest.phone ?? "Not provided"} />
                {(selectedRow.guest.idType || selectedRow.guest.idNumber) && (
                  <DetailBlock
                    label="ID"
                    value={[selectedRow.guest.idType, selectedRow.guest.idNumber].filter(Boolean).join(" — ")}
                  />
                )}
                <DetailBlock label="Source" value={titleFromStatus(selectedRow.reservation.source)} />
                <DetailBlock label="Stay" value={`${selectedRow.reservation.checkInDate} to ${selectedRow.reservation.checkOutDate}`} />
                <DetailBlock label="Guests" value={`${selectedRow.reservation.adults} adult(s), ${selectedRow.reservation.children} child(ren)`} />
                <DetailBlock label="Deposit" value={titleFromStatus(selectedRow.reservation.depositStatus)} />
                <DetailBlock
                  label="Last Confirmation"
                  value={selectedRow.reservation.lastConfirmationSentAt ? toDisplayDateTime(selectedRow.reservation.lastConfirmationSentAt) : "Not sent"}
                />
                <DetailBlock
                  label="Last Updated"
                  value={`${toDisplayDateTime(selectedRow.reservation.updatedAt)} by ${selectedRow.reservation.updatedBy}`}
                />
                <DetailBlock label="Notes" value={selectedRow.reservation.notes || "No notes"} />

                <div className="space-y-2 border-b border-border/50 pb-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Audit Trail</p>
                  {selectedAudit.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No audit events yet.</p>
                  ) : (
                    selectedAudit.slice(0, 8).map((event) => (
                      <div key={event.id} className="rounded-md border border-border/60 p-2 text-xs">
                        <p className="font-medium">{event.summary}</p>
                        <p className="text-muted-foreground">
                          {toDisplayDateTime(event.createdAt)} • {event.actor} • {titleFromStatus(event.action)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

const kpiColors = {
  blue:   { icon: "text-blue-500",    value: "text-blue-600"   },
  violet: { icon: "text-violet-500",  value: "text-violet-600" },
  amber:  { icon: "text-amber-500",   value: "text-amber-600"  },
  green:  { icon: "text-emerald-500", value: "text-emerald-600"},
  red:    { icon: "text-red-500",     value: "text-red-600"    },
};

function KpiCard({
  icon: Icon,
  label,
  value,
  color = "blue",
  warn = false,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color?: keyof typeof kpiColors;
  warn?: boolean;
}) {
  const scheme = warn && value !== "0" ? kpiColors.red : kpiColors[color];
  return (
    <Card>
      <CardContent className="px-4 py-0.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
          <Icon className={cn("h-3.5 w-3.5 shrink-0", scheme.icon)} />
        </div>
        <p className={cn("mt-1.5 text-2xl font-bold tracking-tight", scheme.value)}>{value}</p>
      </CardContent>
    </Card>
  );
}

function ActionButton({
  icon: Icon,
  tooltip,
  onClick,
  disabled,
  iconClassName,
}: {
  icon: ComponentType<{ className?: string }>;
  tooltip: string;
  onClick: () => void;
  disabled?: boolean;
  iconClassName?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <Button
          size="sm"
          type="button"
          variant="ghost"
          disabled={disabled}
          className="h-7 w-7 p-0"
          onClick={(e) => { e.stopPropagation(); onClick(); }}
        >
          <Icon className={cn("h-3.5 w-3.5", iconClassName)} />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}

function GuestAvatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
  return (
    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
      {initials}
    </span>
  );
}

function formatDate(dateStr: string): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function nightCount(checkIn: string, checkOut: string): number {
  const a = new Date(`${checkIn}T00:00:00`);
  const b = new Date(`${checkOut}T00:00:00`);
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86_400_000));
}

function statusBadgeClass(status: ReservationStatus): string {
  switch (status) {
    case "confirmed":   return "border-emerald-600 bg-emerald-600 text-white";
    case "checked_in":  return "border-blue-600 bg-blue-600 text-white";
    case "checked_out": return "border-zinc-500 bg-zinc-500 text-white";
    case "cancelled":   return "border-zinc-400 bg-zinc-400 text-white";
    case "no_show":     return "border-red-600 bg-red-600 text-white";
  }
}

function depositBadgeClass(depositStatus: string): string {
  return depositStatus === "paid"
    ? "border-emerald-600 bg-emerald-600 text-white"
    : "border-amber-500 bg-amber-500 text-white";
}

function DetailBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1 border-b border-border/50 pb-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-sm">{value}</p>
    </div>
  );
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function dateOnly(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function matchesDateFilter(checkInDate: string, filter: DateFilter, today: string, tomorrow: string, weekEnd: string): boolean {
  if (filter === "all") return true;
  if (filter === "today") return checkInDate === today;
  if (filter === "tomorrow") return checkInDate === tomorrow;
  return checkInDate >= today && checkInDate <= weekEnd;
}

function toDisplayDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}
