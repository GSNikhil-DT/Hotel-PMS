import {
  type CreateReservationInput,
  type DashboardSnapshot,
  type Folio,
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
  { id: "r-101", roomNumber: "101", roomTypeId: "rt-standard", floorLabel: "1", status: "available" },
  { id: "r-102", roomNumber: "102", roomTypeId: "rt-standard", floorLabel: "1", status: "available" },
  { id: "r-103", roomNumber: "103", roomTypeId: "rt-standard", floorLabel: "1", status: "dirty" },
  { id: "r-201", roomNumber: "201", roomTypeId: "rt-deluxe", floorLabel: "2", status: "occupied" },
  { id: "r-202", roomNumber: "202", roomTypeId: "rt-deluxe", floorLabel: "2", status: "available" },
  { id: "r-203", roomNumber: "203", roomTypeId: "rt-deluxe", floorLabel: "2", status: "out_of_service" },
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
    total: 2912,
    amountPaid: 1500,
    balanceDue: 1412,
  },
];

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
    const room = rooms.find((item) => item.id === reservation.roomId);
    const roomType = findRoomTypeByRoom(reservation.roomId);

    if (!guest) {
      throw new Error(`Guest not found for reservation ${reservation.id}`);
    }

    return { reservation, guest, room, roomType };
  });
}

function createFolioForReservation(reservation: Reservation): Folio {
  const roomType = findRoomTypeByRoom(reservation.roomId) ?? roomTypes[0];
  const nights = nightsBetween(reservation.checkInDate, reservation.checkOutDate);
  const subtotal = nights * roomType.baseRate;
  const taxTotal = Math.round(subtotal * TAX_RATE);
  const total = subtotal + taxTotal;

  return {
    id: makeId("fol"),
    reservationId: reservation.id,
    subtotal,
    taxTotal,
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
    const checkInsToday = reservations.filter(
      (reservation) => reservation.status === "checked_in" && reservation.checkInDate === todayKey,
    ).length;

    const checkOutsToday = reservations.filter(
      (reservation) => reservation.status === "checked_out" && reservation.checkOutDate === todayKey,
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

    const guest: Guest = {
      id: makeId("g"),
      fullName: input.guestName,
      phone: input.phone,
      isVip: false,
      isBlacklisted: false,
    };

    guests.push(guest);

    const now = new Date().toISOString();
    const reservation: Reservation = {
      id: makeId("res"),
      guestId: guest.id,
      status: "confirmed",
      depositStatus: input.depositStatus,
      source: input.source,
      commissionPercent: 0,
      checkInDate: input.checkInDate,
      checkOutDate: input.checkOutDate,
      adults: input.adults,
      children: input.children,
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
      updatedBy: actor,
    };

    reservations.push(reservation);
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
    if (!reservation) return;
    if (reservation.status !== "confirmed") return;
    reservation.status = "no_show";
    assignReservationMeta(reservation, "Reservations Desk", "Reservation marked as no-show.");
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

  listArrivals(): ReservationRow[] {
    return joinReservationRows(
      reservations.filter((reservation) => reservation.status === "confirmed"),
    );
  }

  listInHouse(): ReservationRow[] {
    return joinReservationRows(
      reservations.filter((reservation) => reservation.status === "checked_in"),
    );
  }

  checkInReservation(reservationId: string): void {
    const reservation = reservations.find((item) => item.id === reservationId);
    if (!reservation || reservation.status !== "confirmed") return;
    if (reservation.checkInDate > dateOnly(new Date())) {
      throw new Error("Cannot check in before arrival date.");
    }

    const availableRoom = rooms.find((room) => room.status === "available");
    if (!availableRoom) {
      throw new Error("No available room for check-in.");
    }

    reservation.status = "checked_in";
    reservation.roomId = availableRoom.id;
    availableRoom.status = "occupied";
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
      if (!reservation) {
        throw new Error(`Reservation missing for folio ${folio.id}`);
      }
      const guest = guests.find((item) => item.id === reservation.guestId);
      if (!guest) {
        throw new Error(`Guest missing for folio ${folio.id}`);
      }
      const folioPayments = payments.filter((item) => item.folioId === folio.id);
      return { folio, reservation, guest, payments: folioPayments };
    });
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

  collectPayment(folioId: string, amount: number, method: PaymentMethod): void {
    const folio = folios.find((item) => item.id === folioId);
    if (!folio || amount <= 0) return;

    const appliedAmount = Math.min(amount, folio.balanceDue);
    if (appliedAmount <= 0) return;

    payments.push({
      id: makeId("pay"),
      folioId,
      method,
      amount: appliedAmount,
      createdAt: new Date().toISOString(),
    });

    folio.amountPaid += appliedAmount;
    folio.balanceDue = Math.max(folio.total - folio.amountPaid, 0);
  }
}
