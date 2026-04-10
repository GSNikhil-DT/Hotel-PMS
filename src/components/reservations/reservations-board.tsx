"use client";

import { type ComponentType, startTransition, useEffect, useMemo, useOptimistic, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, BadgeCheck, Ban, CalendarRange, LogOut, Pencil, RotateCcw, Search, UserX, Users } from "lucide-react";

import { CreateReservationSheet } from "@/components/forms/create-reservation-sheet";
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
  type ReservationAuditEvent,
  type ReservationRow,
  type ReservationStatus,
  type RoomStatus,
} from "@/lib/pms";
import { titleFromStatus } from "@/lib/pms/format";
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

type ReservationsBoardProps = {
  rows: ReservationRow[];
  rooms: Array<{ status: RoomStatus }>;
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
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const today = dateOnly(new Date());
  const tomorrow = dateOnly(addDays(new Date(), 1));
  const weekEnd = dateOnly(addDays(new Date(), 7));

  useEffect(() => {
    if (!bulkFeedback) return;
    const timer = setTimeout(() => setBulkFeedback(null), 4000);
    return () => clearTimeout(timer);
  }, [bulkFeedback]);

  useEffect(() => {
    if (!actionError) return;
    const timer = setTimeout(() => setActionError(null), 5000);
    return () => clearTimeout(timer);
  }, [actionError]);

  // -------------------------------------------------------------------------
  // Action handlers — optimistic update fires instantly, server syncs after
  // -------------------------------------------------------------------------

  const runMutation = (
    optimisticUpdate: OptimisticUpdate,
    serverAction: () => void | Promise<void>,
  ) => {
    startTransition(async () => {
      updateOptimistic(optimisticUpdate);
      try {
        await serverAction();
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Action failed.");
      }
      router.refresh();
    });
  };

  const handleCancel = (reservationId: string) => {
    const fd = new FormData();
    fd.set("reservationId", reservationId);
    runMutation({ type: "cancel", reservationId }, () => cancelReservationAction(fd));
  };

  const handleReinstate = (reservationId: string) => {
    const fd = new FormData();
    fd.set("reservationId", reservationId);
    runMutation({ type: "reinstate", reservationId }, () => reinstateReservationAction(fd));
  };

  const handleDepositPaid = (reservationId: string) => {
    const fd = new FormData();
    fd.set("reservationId", reservationId);
    runMutation({ type: "deposit_paid", reservationId }, () => markDepositPaidAction(fd));
  };

  const handleNoShow = (reservationId: string) => {
    const fd = new FormData();
    fd.set("reservationId", reservationId);
    runMutation({ type: "no_show", reservationId }, () => markReservationNoShowAction(fd));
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
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Could not update reservation.");
      }
      router.refresh();
    });
  };

  const handleBulkNoShow = () => {
    if (selectedIds.length === 0) return;
    const ids = [...selectedIds];
    const fd = new FormData();
    fd.set("reservationIds", ids.join(","));
    startTransition(async () => {
      updateOptimistic({ type: "bulk_no_show", reservationIds: ids });
      const result = await bulkMarkNoShowAction(fd);
      setBulkFeedback(`Marked ${result.updated} reservation(s) as no-show.`);
      setSelectedIds([]);
      router.refresh();
    });
  };

  const handleSendConfirmations = () => {
    if (selectedIds.length === 0) return;
    const fd = new FormData();
    fd.set("reservationIds", selectedIds.join(","));
    startTransition(async () => {
      const result = await sendReservationConfirmationsAction(fd);
      setBulkFeedback(`Confirmation queue updated for ${result.sent} reservation(s).`);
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
    const availableRooms = rooms.filter((room) => room.status === "available").length;
    const dirtyRooms = rooms.filter((room) => room.status === "dirty").length;
    const outOfServiceRooms = rooms.filter(
      (room) => room.status === "out_of_order" || room.status === "out_of_service",
    ).length;
    const operationalRooms = rooms.length - outOfServiceRooms;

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
      availableRooms,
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
          action={createReservationAction}
          existingRows={validationRows}
          operationalRoomCount={capacity.operationalRooms}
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
            <Button type="button" size="sm" variant="outline" disabled={selectedIds.length === 0} onClick={handleBulkNoShow}>
              Mark No-show
            </Button>
            {bulkFeedback && <span className="text-xs text-muted-foreground">{bulkFeedback}</span>}
            {actionError && <span className="text-xs text-destructive">{actionError}</span>}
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
                  <TableHead>Source</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Deposit</TableHead>
                  <TableHead className="w-24 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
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
                            <p className="font-medium leading-tight">{row.guest.fullName}</p>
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
                                onClick={() => handleCancel(row.reservation.id)}
                              />
                              <ActionButton
                                icon={UserX}
                                tooltip="No-show"
                                onClick={() => handleNoShow(row.reservation.id)}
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
    case "confirmed":   return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "checked_in":  return "border-blue-200 bg-blue-50 text-blue-700";
    case "checked_out": return "border-zinc-200 bg-zinc-50 text-zinc-600";
    case "cancelled":   return "border-zinc-200 bg-zinc-50 text-zinc-500";
    case "no_show":     return "border-red-200 bg-red-50 text-red-700";
  }
}

function depositBadgeClass(depositStatus: string): string {
  return depositStatus === "paid"
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : "border-amber-200 bg-amber-50 text-amber-700";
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
