import {
  type CreateReservationInput,
  type DashboardSnapshot,
  type Folio,
  type FolioCharge,
  type FolioRow,
  type Guest,
  type GuestFlag,
  type GuestProfile,
  type GuestReservationSummary,
  type Payment,
  type PaymentMethod,
  type PmsRepository,
  type Reservation,
  type ReservationAuditEvent,
  type ReservationRow,
  type Room,
  type RoomStatus,
  type RoomType,
  type UpdateGuestInput,
  type UpdateReservationInput,
} from "@/lib/pms/types";

const TAX_RATE = 0.12;

const roomTypes: RoomType[] = [
  { id: "rt-standard", name: "Standard", baseRate: 1800, maxOccupancy: 2 },
  { id: "rt-deluxe", name: "Deluxe", baseRate: 2600, maxOccupancy: 3 },
];

const rooms: Room[] = [
  { id: "r-101", roomNumber: "101", roomTypeId: "rt-standard", floorLabel: "1", status: "available", isActive: true, isSmoking: false, bedType: "Double Bed" },
  { id: "r-102", roomNumber: "102", roomTypeId: "rt-standard", floorLabel: "1", status: "available", isActive: true, isSmoking: false, bedType: "Twin Beds" },
  { id: "r-103", roomNumber: "103", roomTypeId: "rt-standard", floorLabel: "1", status: "dirty", isActive: true, isSmoking: false, bedType: "Double Bed" },
  { id: "r-201", roomNumber: "201", roomTypeId: "rt-deluxe", floorLabel: "2", status: "occupied", isActive: true, isSmoking: false, bedType: "King Bed" },
  { id: "r-202", roomNumber: "202", roomTypeId: "rt-deluxe", floorLabel: "2", status: "available", isActive: true, isSmoking: true, bedType: "Double Bed" },
  { id: "r-203", roomNumber: "203", roomTypeId: "rt-deluxe", floorLabel: "2", status: "out_of_service", isActive: false, isSmoking: false, bedType: "Queen Bed" },
];

const guests: Guest[] = [
  { id: "g-1", fullName: "Aarav Gupta",  phone: "+91-9980000011", isVip: true,  isBlacklisted: false },
  { id: "g-2", fullName: "Neha Sharma",  phone: "+91-9980000012", isVip: false, isBlacklisted: false },
  { id: "g-3", fullName: "Rohan Singh",  phone: "+91-9980000013", isVip: false, isBlacklisted: false },
  { id: "g-4", fullName: "Priya Verma",  phone: "+91-9980000014", isVip: false, isBlacklisted: false },
];

const today = dateOnly(new Date());
const tomorrow = dateOnly(addDays(new Date(), 1));
const nowIso = new Date().toISOString();

const reservations: Reservation[] = [
  {
    id: "res-1",
    guestId: "g-1",
    status: "confirmed",
    depositStatus: "paid",
    source: "walk_in",
    commissionPercent: 0,
    checkInDate: today,
    checkOutDate: tomorrow,
    adults: 2,
    children: 0,
    keyCardsIssued: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    updatedBy: "Owner",
  },
  {
    id: "res-2",
    guestId: "g-2",
    roomId: "r-201",
    status: "checked_in",
    depositStatus: "paid",
    source: "phone",
    commissionPercent: 0,
    checkInDate: today,
    checkOutDate: tomorrow,
    adults: 2,
    children: 1,
    keyCardsIssued: 2,
    createdAt: nowIso,
    updatedAt: nowIso,
    updatedBy: "Owner",
  },
  {
    id: "res-3",
    guestId: "g-3",
    status: "confirmed",
    depositStatus: "pending",
    source: "online",
    commissionPercent: 15,
    checkInDate: today,
    checkOutDate: tomorrow,
    adults: 1,
    children: 0,
    keyCardsIssued: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    updatedBy: "Owner",
  },
  {
    id: "res-4",
    guestId: "g-4",
    status: "cancelled",
    depositStatus: "pending",
    source: "phone",
    commissionPercent: 0,
    checkInDate: tomorrow,
    checkOutDate: dateOnly(addDays(new Date(), 3)),
    adults: 2,
    children: 0,
    keyCardsIssued: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    updatedBy: "Owner",
  },
];

const reservationAuditEvents: ReservationAuditEvent[] = [
  {
    id: "audit-1",
    reservationId: "res-1",
    actor: "Owner",
    action: "created",
    summary: "Reservation created as confirmed.",
    createdAt: nowIso,
  },
  {
    id: "audit-2",
    reservationId: "res-3",
    actor: "Owner",
    action: "created",
    summary: "Reservation created as confirmed via online channel.",
    createdAt: nowIso,
  },
];

const folios: Folio[] = [
  {
    id: "fol-2",
    reservationId: "res-2",
    subtotal: 2600,
    taxTotal: 312,
    chargesTotal: 0,
    total: 2912,
    amountPaid: 1500,
    balanceDue: 1412,
  },
];

const folioCharges: FolioCharge[] = [];

const payments: Payment[] = [
  {
    id: "pay-1",
    folioId: "fol-2",
    method: "upi",
    amount: 1500,
    createdAt: new Date().toISOString(),
  },
];

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function addAuditEvent(reservationId: string, actor: string, action: string, summary: string): void {
  reservationAuditEvents.push({
    id: makeId("audit"),
    reservationId,
    actor,
    action,
    summary,
    createdAt: new Date().toISOString(),
  });
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function dateOnly(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function nightsBetween(checkInDate: string, checkOutDate: string): number {
  const start = new Date(`${checkInDate}T00:00:00Z`).getTime();
  const end = new Date(`${checkOutDate}T00:00:00Z`).getTime();
  const nights = Math.round((end - start) / (1000 * 60 * 60 * 24));
  return Math.max(nights, 1);
}

function findRoomTypeByRoom(roomId?: string): RoomType | undefined {
  if (!roomId) return undefined;
  const room = rooms.find((item) => item.id === roomId);
  if (!room) return undefined;
  return roomTypes.find((type) => type.id === room.roomTypeId);
}

function isActiveReservationStatus(status: Reservation["status"]): boolean {
  return status !== "cancelled" && status !== "no_show" && status !== "checked_out";
}

function isOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA < endB && startB < endA;
}

function listOpenDemandForDate(targetDate: string): Reservation[] {
  return reservations.filter((reservation) => {
    if (!isActiveReservationStatus(reservation.status)) return false;
    return reservation.checkInDate <= targetDate && reservation.checkOutDate > targetDate;
  });
}

function listCapacityConflictsForReservation(
  checkInDate: string,
  checkOutDate: string,
  excludeReservationId?: string,
): number {
  const operationalRooms = rooms.filter(
    (room) => room.status !== "out_of_order" && room.status !== "out_of_service",
  ).length;
  let highestDemand = 0;

  for (
    let current = new Date(`${checkInDate}T00:00:00`);
    current < new Date(`${checkOutDate}T00:00:00`);
    current.setDate(current.getDate() + 1)
  ) {
    const dateKey = dateOnly(current);
    const demand = listOpenDemandForDate(dateKey).filter(
      (reservation) => reservation.id !== excludeReservationId,
    ).length;
    highestDemand = Math.max(highestDemand, demand + 1);
  }

  return Math.max(0, highestDemand - operationalRooms);
}

function findPotentialDuplicate(
  guestPhone: string | undefined,
  checkInDate: string,
  checkOutDate: string,
  excludeReservationId?: string,
): Reservation | undefined {
  if (!guestPhone) return undefined;
  const normalized = guestPhone.trim();

  return reservations.find((reservation) => {
    if (reservation.id === excludeReservationId) return false;
    if (!isActiveReservationStatus(reservation.status)) return false;
    const guest = guests.find((item) => item.id === reservation.guestId);
    if (!guest?.phone) return false;
    if (guest.phone.trim() !== normalized) return false;
    return isOverlap(checkInDate, checkOutDate, reservation.checkInDate, reservation.checkOutDate);
  });
}

function joinReservationRows(list: Reservation[]): ReservationRow[] {
  return list.map((reservation) => {
    const guest = guests.find((item) => item.id === reservation.guestId);
    if (!guest) throw new Error(`Guest not found for reservation ${reservation.id}`);

    const room = rooms.find((item) => item.id === reservation.roomId);
    // Prefer roomType from assigned room; fall back to reserved room type
    const roomType = room
      ? roomTypes.find((t) => t.id === room.roomTypeId)
      : (reservation.roomTypeId ? roomTypes.find((t) => t.id === reservation.roomTypeId) : undefined);
    const folio = folios.find((f) => f.reservationId === reservation.id);
    const charges = folio ? folioCharges.filter((c) => c.folioId === folio.id) : [];

    return { reservation, guest, room, roomType, folio, charges };
  });
}

function createFolioForReservation(reservation: Reservation): Folio {
  const roomType = findRoomTypeByRoom(reservation.roomId) ?? roomTypes[0];
  const nights = nightsBetween(reservation.checkInDate, reservation.checkOutDate);
  const effectiveRate = reservation.rateOverride != null && reservation.rateOverride > 0 ? reservation.rateOverride : roomType.baseRate;
  const subtotal = nights * effectiveRate;
  const taxTotal = Math.round(subtotal * TAX_RATE);
  const total = subtotal + taxTotal;

  return {
    id: makeId("fol"),
    reservationId: reservation.id,
    subtotal,
    taxTotal,
    chargesTotal: 0,
    total,
    amountPaid: 0,
    balanceDue: total,
  };
}

function assignReservationMeta(
  reservation: Reservation,
  actor: string,
  actionSummary: string,
): void {
  reservation.updatedAt = new Date().toISOString();
  reservation.updatedBy = actor;
  addAuditEvent(reservation.id, actor, "updated", actionSummary);
}

export class MockPmsRepository implements PmsRepository {
  getDashboardSnapshot(): DashboardSnapshot {
    const totalOperationalRooms = rooms.filter(
      (room) => room.status !== "out_of_order" && room.status !== "out_of_service",
    ).length;
    const occupiedRooms = rooms.filter((room) => room.status === "occupied").length;
    const occupancyPercent =
      totalOperationalRooms === 0
        ? 0
        : Math.round((occupiedRooms / totalOperationalRooms) * 100);

    const todayKey = dateOnly(new Date());
    // Expected arrivals today (confirmed, not yet checked in)
    const checkInsToday = reservations.filter(
      (reservation) => reservation.status === "confirmed" && reservation.checkInDate === todayKey,
    ).length;

    // Expected departures today (checked in, due to check out today)
    const checkOutsToday = reservations.filter(
      (reservation) => reservation.status === "checked_in" && reservation.checkOutDate === todayKey,
    ).length;

    const pendingDues = folios.reduce((sum, folio) => sum + folio.balanceDue, 0);

    const dirtyRooms = rooms.filter((room) => room.status === "dirty").length;
    const arrivalsPending = reservations.filter(
      (reservation) => reservation.status === "confirmed" && reservation.checkInDate <= todayKey,
    ).length;

    const alerts: string[] = [];
    if (dirtyRooms > 0) alerts.push(`${dirtyRooms} room(s) pending cleaning`);
    if (arrivalsPending > 0) alerts.push(`${arrivalsPending} confirmed arrival(s) pending check-in`);
    if (pendingDues > 0) alerts.push(`Outstanding dues: INR ${pendingDues.toLocaleString("en-IN")}`);

    return {
      occupancyPercent,
      checkInsToday,
      checkOutsToday,
      pendingDues,
      roomStatusSummary: [
        { label: "Available", value: rooms.filter((room) => room.status === "available").length },
        { label: "Occupied", value: rooms.filter((room) => room.status === "occupied").length },
        { label: "Dirty", value: rooms.filter((room) => room.status === "dirty").length },
        {
          label: "Out of Service",
          value: rooms.filter(
            (room) => room.status === "out_of_order" || room.status === "out_of_service",
          ).length,
        },
      ],
      alerts: alerts.length > 0 ? alerts : ["All operations are stable."],
    };
  }

  listReservations(): ReservationRow[] {
    return joinReservationRows(
      [...reservations].sort((a, b) => b.checkInDate.localeCompare(a.checkInDate)),
    );
  }

  createReservation(input: CreateReservationInput): Reservation {
    const actor = input.createdBy?.trim() || "Reservations Desk";

    const duplicate = findPotentialDuplicate(input.phone, input.checkInDate, input.checkOutDate);
    if (duplicate) {
      throw new Error(
        `Possible duplicate reservation with the same phone overlaps booking ${duplicate.id}.`,
      );
    }

    const gap = listCapacityConflictsForReservation(input.checkInDate, input.checkOutDate);
    if (gap > 0) {
      throw new Error(`Capacity exceeded by ${gap} room(s) for these dates.`);
    }

    // Reuse existing guest if phone matches, otherwise create a new one
    const existingGuest = input.phone?.trim()
      ? guests.find((g) => g.phone?.trim() === input.phone!.trim())
      : undefined;

    let guest: Guest;
    if (existingGuest) {
      existingGuest.fullName = input.guestName;
      guest = existingGuest;
    } else {
      guest = {
        id: makeId("g"),
        fullName: input.guestName,
        phone: input.phone,
        isVip: false,
        isBlacklisted: false,
      };
      guests.push(guest);
    }

    const resolvedRoomTypeId = input.roomTypeId ?? roomTypes[0]?.id;
    const now = new Date().toISOString();
    const reservation: Reservation = {
      id: makeId("res"),
      guestId: guest.id,
      roomTypeId: resolvedRoomTypeId,
      status: "confirmed",
      depositStatus: input.depositStatus,
      source: input.source,
      commissionPercent: 0,
      rateOverride: input.rateOverride,
      checkInDate: input.checkInDate,
      checkOutDate: input.checkOutDate,
      adults: input.adults,
      children: input.children,
      keyCardsIssued: 1,
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
      updatedBy: actor,
    };

    reservations.push(reservation);

    // Create estimated folio immediately so deposits can be collected pre-check-in
    const rt = roomTypes.find((t) => t.id === resolvedRoomTypeId) ?? roomTypes[0];
    if (rt) {
      const nights = nightsBetween(reservation.checkInDate, reservation.checkOutDate);
      const effectiveRate = input.rateOverride != null && input.rateOverride > 0 ? input.rateOverride : rt.baseRate;
      const subtotal = nights * effectiveRate;
      const taxTotal = Math.round(subtotal * TAX_RATE);
      folios.push({
        id: makeId("fol"),
        reservationId: reservation.id,
        subtotal,
        taxTotal,
        chargesTotal: 0,
        total: subtotal + taxTotal,
        amountPaid: 0,
        balanceDue: subtotal + taxTotal,
      });
    }

    addAuditEvent(reservation.id, actor, "created", "Reservation created as confirmed.");
    return reservation;
  }

  updateReservation(input: UpdateReservationInput): Reservation {
    const reservation = reservations.find((item) => item.id === input.reservationId);
    if (!reservation) {
      throw new Error("Reservation not found.");
    }
    if (reservation.status === "checked_out" || reservation.status === "cancelled") {
      throw new Error("This reservation can no longer be edited.");
    }

    const duplicate = findPotentialDuplicate(
      input.phone,
      input.checkInDate,
      input.checkOutDate,
      input.reservationId,
    );
    if (duplicate) {
      throw new Error(
        `Possible duplicate reservation with the same phone overlaps booking ${duplicate.id}.`,
      );
    }

    const gap = listCapacityConflictsForReservation(
      input.checkInDate,
      input.checkOutDate,
      input.reservationId,
    );
    if (gap > 0) {
      throw new Error(`Capacity exceeded by ${gap} room(s) for these dates.`);
    }

    const guest = guests.find((item) => item.id === reservation.guestId);
    if (!guest) {
      throw new Error("Guest not found.");
    }

    guest.fullName = input.guestName;
    guest.phone = input.phone;
    reservation.source = input.source;
    reservation.depositStatus = input.depositStatus;
    reservation.checkInDate = input.checkInDate;
    reservation.checkOutDate = input.checkOutDate;
    reservation.adults = input.adults;
    reservation.children = input.children;
    reservation.notes = input.notes;

    const actor = input.createdBy?.trim() || "Reservations Desk";
    assignReservationMeta(reservation, actor, "Reservation details updated.");
    return reservation;
  }

  cancelReservation(reservationId: string): void {
    const reservation = reservations.find((item) => item.id === reservationId);
    if (!reservation) return;
    if (reservation.status === "checked_in" || reservation.status === "checked_out") return;
    reservation.status = "cancelled";
    assignReservationMeta(reservation, "Reservations Desk", "Reservation cancelled.");
  }

  reinstateReservation(reservationId: string): void {
    const reservation = reservations.find((item) => item.id === reservationId);
    if (!reservation || reservation.status !== "cancelled") return;

    const gap = listCapacityConflictsForReservation(
      reservation.checkInDate,
      reservation.checkOutDate,
      reservationId,
    );
    if (gap > 0) {
      throw new Error(`Cannot reinstate: capacity exceeded by ${gap} room(s) for those dates.`);
    }

    reservation.status = "confirmed";
    assignReservationMeta(reservation, "Reservations Desk", "Reservation reinstated from cancelled.");
  }

  markReservationNoShow(reservationId: string): void {
    const reservation = reservations.find((item) => item.id === reservationId);
    if (!reservation || reservation.status !== "confirmed") return;
    reservation.status = "no_show";
    assignReservationMeta(reservation, "Reservations Desk", "Reservation marked as no-show. Folio voided.");
    const folio = folios.find((f) => f.reservationId === reservationId);
    if (folio) folio.balanceDue = 0;
  }

  markDepositPaid(reservationId: string): void {
    const reservation = reservations.find((item) => item.id === reservationId);
    if (!reservation || reservation.depositStatus === "paid") return;
    reservation.depositStatus = "paid";
    assignReservationMeta(reservation, "Reservations Desk", "Deposit marked as paid.");
  }

  bulkMarkNoShow(reservationIds: string[], actor = "Reservations Desk"): number {
    const idSet = new Set(reservationIds);
    let updated = 0;

    reservations.forEach((reservation) => {
      if (!idSet.has(reservation.id)) return;
      if (reservation.status !== "confirmed") return;
      reservation.status = "no_show";
      reservation.updatedAt = new Date().toISOString();
      reservation.updatedBy = actor;
      addAuditEvent(reservation.id, actor, "status_bulk_update", "Marked as no-show in bulk action.");
      updated += 1;
    });

    return updated;
  }

  sendReservationConfirmations(reservationIds: string[], actor = "Reservations Desk"): number {
    const idSet = new Set(reservationIds);
    let sent = 0;

    reservations.forEach((reservation) => {
      if (!idSet.has(reservation.id)) return;
      if (reservation.status === "cancelled" || reservation.status === "no_show") return;
      reservation.lastConfirmationSentAt = new Date().toISOString();
      reservation.updatedAt = reservation.lastConfirmationSentAt;
      reservation.updatedBy = actor;
      addAuditEvent(
        reservation.id,
        actor,
        "confirmation_sent",
        "Guest confirmation queued for SMS/WhatsApp delivery.",
      );
      sent += 1;
    });

    return sent;
  }

  listReservationAuditEvents(reservationId: string): ReservationAuditEvent[] {
    return reservationAuditEvents
      .filter((event) => event.reservationId === reservationId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  batchListReservationAuditEvents(reservationIds: string[]): Record<string, ReservationAuditEvent[]> {
    const result: Record<string, ReservationAuditEvent[]> = {};
    for (const event of reservationAuditEvents) {
      if (reservationIds.includes(event.reservationId)) {
        (result[event.reservationId] ??= []).push(event);
      }
    }
    // Sort each list descending
    for (const id of Object.keys(result)) {
      result[id].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return result;
  }

  listArrivals(): ReservationRow[] {
    const today = dateOnly(new Date());
    return joinReservationRows(
      reservations.filter(
        (reservation) => reservation.status === "confirmed" && reservation.checkInDate === today,
      ),
    );
  }

  listInHouse(): ReservationRow[] {
    return joinReservationRows(
      reservations.filter((reservation) => reservation.status === "checked_in"),
    );
  }

  listAvailableRooms(roomTypeId?: string) {
    const filtered = rooms.filter(
      (r) => r.status === "available" && r.isActive && (!roomTypeId || r.roomTypeId === roomTypeId),
    );
    return Promise.resolve(
      filtered.map((r) => {
        const rt = roomTypes.find((t) => t.id === r.roomTypeId) ?? roomTypes[0];
        return { ...r, roomType: rt };
      }),
    );
  }

  checkInReservation(input: import("@/lib/pms/types").CheckInInput): void {
    const { reservationId, roomId, keyCardsIssued } = input;
    const reservation = reservations.find((item) => item.id === reservationId);
    if (!reservation || reservation.status !== "confirmed") return;

    const selectedRoom = rooms.find((room) => room.id === roomId && room.status === "available");
    if (!selectedRoom) throw new Error("Selected room is not available.");

    reservation.status = "checked_in";
    reservation.roomId = selectedRoom.id;
    reservation.keyCardsIssued = keyCardsIssued;
    selectedRoom.status = "occupied";
    assignReservationMeta(reservation, "Front Desk", "Guest checked in.");

    const existingFolio = folios.find((item) => item.reservationId === reservation.id);
    if (!existingFolio) {
      folios.push(createFolioForReservation(reservation));
    }
  }

  checkOutReservation(reservationId: string): void {
    const reservation = reservations.find((item) => item.id === reservationId);
    if (!reservation || reservation.status !== "checked_in") return;

    reservation.status = "checked_out";
    assignReservationMeta(reservation, "Front Desk", "Guest checked out.");

    if (reservation.roomId) {
      const room = rooms.find((item) => item.id === reservation.roomId);
      if (room) {
        room.status = "dirty";
      }
    }
  }

  listRooms(): Array<Room & { roomType: RoomType }> {
    return rooms
      .map((room) => {
        const roomType = roomTypes.find((type) => type.id === room.roomTypeId);
        if (!roomType) {
          throw new Error(`Room type not found for room ${room.id}`);
        }
        return { ...room, roomType };
      })
      .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber));
  }

  markRoomAsCleaned(roomId: string): void {
    const room = rooms.find((item) => item.id === roomId);
    if (!room || room.status !== "dirty") return;
    room.status = "available";
  }

  listFolios(): FolioRow[] {
    return folios.map((folio) => {
      const reservation = reservations.find((item) => item.id === folio.reservationId);
      if (!reservation) throw new Error(`Reservation missing for folio ${folio.id}`);
      const guest = guests.find((item) => item.id === reservation.guestId);
      if (!guest) throw new Error(`Guest missing for folio ${folio.id}`);
      return {
        folio,
        reservation,
        guest,
        payments: payments.filter((item) => item.folioId === folio.id),
        charges: folioCharges.filter((item) => item.folioId === folio.id),
      };
    });
  }

  getInvoiceData(folioId: string): FolioRow | null {
    const folio = folios.find((f) => f.id === folioId);
    if (!folio) return null;
    const reservation = reservations.find((item) => item.id === folio.reservationId);
    if (!reservation) return null;
    const guest = guests.find((item) => item.id === reservation.guestId);
    if (!guest) return null;
    return {
      folio,
      reservation,
      guest,
      payments: payments.filter((item) => item.folioId === folio.id),
      charges: folioCharges.filter((item) => item.folioId === folio.id),
    };
  }

  getReceiptData(paymentId: string): import("@/lib/pms/types").ReceiptData | null {
    const payment = payments.find((p) => p.id === paymentId);
    if (!payment) return null;
    const folio = folios.find((f) => f.id === payment.folioId);
    if (!folio) return null;
    const reservation = reservations.find((r) => r.id === folio.reservationId);
    if (!reservation) return null;
    const guest = guests.find((g) => g.id === reservation.guestId);
    if (!guest) return null;
    return { payment, folio, reservation, guest };
  }

  addFolioCharge(folioId: string, description: string, amount: number): void {
    const folio = folios.find((f) => f.id === folioId);
    if (!folio || amount <= 0) return;

    folioCharges.push({
      id: makeId("chg"),
      folioId,
      description: description.trim(),
      amount,
      createdAt: new Date().toISOString(),
    });

    folio.chargesTotal += amount;
    folio.total = folio.subtotal + folio.taxTotal + folio.chargesTotal;
    folio.balanceDue = Math.max(folio.total - folio.amountPaid, 0);
  }

  checkOutOnCredit(reservationId: string, creditNote: string): void {
    const reservation = reservations.find((r) => r.id === reservationId);
    if (!reservation || reservation.status !== "checked_in") return;

    reservation.status = "checked_out";
    assignReservationMeta(reservation, "Front Desk", `Checked out on credit. Note: ${creditNote}`);

    if (reservation.roomId) {
      const room = rooms.find((r) => r.id === reservation.roomId);
      if (room) room.status = "dirty";
    }

    const folio = folios.find((f) => f.reservationId === reservationId);
    if (folio) folio.creditNote = creditNote.trim();
  }

  listGuestProfiles(): GuestProfile[] {
    const today = dateOnly(new Date());

    return guests.map((guest) => {
      const guestReservations = reservations
        .filter((r) => r.guestId === guest.id)
        .sort((a, b) => b.checkInDate.localeCompare(a.checkInDate));

      const activeStatuses: Reservation["status"][] = ["confirmed", "checked_in"];
      const completedStatuses: Reservation["status"][] = ["checked_out", "no_show"];

      const visitCount = guestReservations.filter(
        (r) => r.status === "checked_out" || r.status === "checked_in",
      ).length;

      const totalNights = guestReservations
        .filter((r) => r.status === "checked_out" || r.status === "checked_in")
        .reduce((sum, r) => sum + nightsBetween(r.checkInDate, r.checkOutDate), 0);

      const totalSpent = guestReservations.reduce((sum, r) => {
        const folio = folios.find((f) => f.reservationId === r.id);
        return sum + (folio ? folio.amountPaid : 0);
      }, 0);

      const stays = guestReservations.filter(
        (r) => r.status === "checked_out" || r.status === "checked_in" || r.status === "confirmed",
      );
      const firstStay = stays.length > 0 ? stays[stays.length - 1].checkInDate : undefined;
      const lastStay = stays.length > 0 ? stays[0].checkInDate : undefined;

      let currentStatus: GuestProfile["currentStatus"] = null;
      if (guestReservations.some((r) => r.status === "checked_in")) {
        currentStatus = "in_house";
      } else if (guestReservations.some((r) => r.status === "confirmed" && r.checkInDate >= today)) {
        currentStatus = "upcoming";
      } else if (guestReservations.some((r) => completedStatuses.includes(r.status))) {
        currentStatus = "past";
      }

      const reservationSummaries: GuestReservationSummary[] = guestReservations.map((r) => {
        const folio = folios.find((f) => f.reservationId === r.id);
        return {
          id: r.id,
          checkInDate: r.checkInDate,
          checkOutDate: r.checkOutDate,
          nights: nightsBetween(r.checkInDate, r.checkOutDate),
          status: r.status,
          source: r.source,
          depositStatus: r.depositStatus,
          amountPaid: folio ? folio.amountPaid : 0,
          balanceDue: folio ? folio.balanceDue : 0,
        };
      });

      return {
        guest,
        visitCount,
        totalNights,
        totalSpent,
        firstStay,
        lastStay,
        currentStatus,
        reservations: reservationSummaries,
      };
    });
  }

  updateGuest(input: UpdateGuestInput): void {
    const guest = guests.find((g) => g.id === input.guestId);
    if (!guest) return;
    guest.fullName = input.fullName;
    guest.phone = input.phone;
    guest.email = input.email;
    guest.nationality = input.nationality;
    guest.idType = input.idType;
    guest.idNumber = input.idNumber;
    guest.notes = input.notes;
  }

  flagGuest(guestId: string, flag: GuestFlag, value: boolean): void {
    const guest = guests.find((g) => g.id === guestId);
    if (!guest) return;
    if (flag === "vip") guest.isVip = value;
    if (flag === "blacklisted") guest.isBlacklisted = value;
  }

  collectPayment(folioId: string, amount: number, method: PaymentMethod, reference?: string): void {
    const folio = folios.find((item) => item.id === folioId);
    if (!folio || amount <= 0) return;

    const appliedAmount = Math.min(amount, folio.balanceDue);
    if (appliedAmount <= 0) return;

    payments.push({
      id: makeId("pay"),
      folioId,
      method,
      amount: appliedAmount,
      reference: reference || undefined,
      createdAt: new Date().toISOString(),
    });

    folio.amountPaid += appliedAmount;
    folio.balanceDue = Math.max(folio.total - folio.amountPaid, 0);
  }

  listRoomTypes(): RoomType[] {
    return [...roomTypes];
  }

  createRoomType(input: { name: string; baseRate: number; maxOccupancy: number }): RoomType {
    const newType: RoomType = { id: makeId("rt"), ...input };
    roomTypes.push(newType);
    return newType;
  }

  updateRoomType(input: { roomTypeId: string; name: string; baseRate: number; maxOccupancy: number }): void {
    const rt = roomTypes.find((t) => t.id === input.roomTypeId);
    if (!rt) return;
    rt.name = input.name;
    rt.baseRate = input.baseRate;
    rt.maxOccupancy = input.maxOccupancy;
  }

  deleteRoomType(roomTypeId: string): void {
    const inUse = rooms.some((r) => r.roomTypeId === roomTypeId);
    if (inUse) throw new Error("Cannot delete room type: one or more rooms still use this type.");
    const idx = roomTypes.findIndex((t) => t.id === roomTypeId);
    if (idx !== -1) roomTypes.splice(idx, 1);
  }

  createRoom(input: { roomNumber: string; roomTypeId: string; floorLabel?: string; bedType?: string; isSmoking?: boolean }): Room {
    const roomType = roomTypes.find((t) => t.id === input.roomTypeId);
    if (!roomType) throw new Error("Room type not found.");
    const newRoom: Room = {
      id: makeId("r"),
      roomNumber: input.roomNumber,
      roomTypeId: input.roomTypeId,
      floorLabel: input.floorLabel,
      bedType: input.bedType,
      isSmoking: input.isSmoking ?? false,
      status: "available",
      isActive: true,
    };
    rooms.push(newRoom);
    return newRoom;
  }

  updateRoom(input: { roomId: string; roomNumber: string; roomTypeId: string; floorLabel?: string; bedType?: string; isSmoking?: boolean }): void {
    const room = rooms.find((r) => r.id === input.roomId);
    if (!room) return;
    room.roomNumber = input.roomNumber;
    room.roomTypeId = input.roomTypeId;
    room.floorLabel = input.floorLabel;
    room.bedType = input.bedType;
    room.isSmoking = input.isSmoking ?? false;
  }

  setRoomStatus(roomId: string, status: RoomStatus): void {
    const room = rooms.find((r) => r.id === roomId);
    if (!room) return;
    room.status = status;
  }

  toggleRoomActive(roomId: string, isActive: boolean, reason?: string): void {
    const room = rooms.find((r) => r.id === roomId);
    if (!room) return;
    if (!isActive && room.status === "occupied") throw new Error("Cannot put an occupied room out of service.");
    room.isActive = isActive;
    room.status = isActive ? "available" : "out_of_service";
    room.outOfServiceReason = isActive ? undefined : reason;
  }

  mergeGuests(targetGuestId: string, sourceGuestId: string): void {
    if (targetGuestId === sourceGuestId) return;
    const target = guests.find((g) => g.id === targetGuestId);
    const sourceIdx = guests.findIndex((g) => g.id === sourceGuestId);
    if (!target || sourceIdx === -1) throw new Error("One or both guest records not found.");

    // Reassign all reservations from source → target
    for (const r of reservations) {
      if (r.guestId === sourceGuestId) r.guestId = targetGuestId;
    }

    // Remove source guest record
    guests.splice(sourceIdx, 1);
  }
}
