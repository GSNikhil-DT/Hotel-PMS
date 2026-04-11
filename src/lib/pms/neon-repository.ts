import { and, eq, gt, inArray, lt, ne, sql } from "drizzle-orm";

import { getDb } from "@/db/client";
import * as schema from "@/db/schema";
import type {
  CheckInInput,
  CreateReservationInput,
  DashboardSnapshot,
  DepositStatus,
  Folio,
  FolioCharge,
  FolioRow,
  Guest,
  GuestFlag,
  GuestProfile,
  GuestReservationSummary,
  Payment,
  PaymentMethod,
  PmsRepository,
  Reservation,
  ReservationAuditEvent,
  ReservationRow,
  Room,
  RoomStatus,
  RoomType,
  UpdateGuestInput,
  UpdateReservationInput,
} from "@/lib/pms/types";

const TAX_RATE = 0.12;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function dateOnly(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function nightsBetween(checkIn: string, checkOut: string): number {
  const a = new Date(`${checkIn}T00:00:00Z`).getTime();
  const b = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Math.max(1, Math.round((b - a) / 86_400_000));
}

function mapRoomType(row: typeof schema.roomTypes.$inferSelect): RoomType {
  return {
    id: row.id,
    name: row.name,
    baseRate: Number(row.baseRate),
    maxOccupancy: row.maxOccupancy,
  };
}

function mapRoom(
  row: typeof schema.rooms.$inferSelect & { roomType: typeof schema.roomTypes.$inferSelect },
): Room & { roomType: RoomType } {
  return {
    id: row.id,
    roomNumber: row.roomNumber,
    roomTypeId: row.roomTypeId,
    floorLabel: row.floorLabel ?? undefined,
    status: row.status,
    isActive: row.isActive,
    outOfServiceReason: row.outOfServiceReason ?? undefined,
    bedType: row.bedType ?? undefined,
    isSmoking: row.isSmoking,
    roomType: {
      id: row.roomType.id,
      name: row.roomType.name,
      baseRate: Number(row.roomType.baseRate),
      maxOccupancy: row.roomType.maxOccupancy,
    },
  };
}

function mapGuest(row: typeof schema.guests.$inferSelect): Guest {
  return {
    id: row.id,
    fullName: row.fullName,
    phone: row.phone ?? undefined,
    email: row.email ?? undefined,
    nationality: row.nationality ?? undefined,
    idType: row.idType ?? undefined,
    idNumber: row.idNumber ?? undefined,
    isVip: row.isVip,
    isBlacklisted: row.isBlacklisted,
    notes: row.notes ?? undefined,
  };
}

function mapReservation(row: typeof schema.reservations.$inferSelect): Reservation {
  return {
    id: row.id,
    guestId: row.guestId,
    roomTypeId: row.roomTypeId ?? undefined,
    roomId: row.roomId ?? undefined,
    status: row.status,
    depositStatus: row.depositStatus as DepositStatus,
    source: row.source,
    commissionPercent: Number(row.commissionPercent),
    rateOverride: row.rateOverride != null ? Number(row.rateOverride) : undefined,
    checkInDate: row.checkInDate,
    checkOutDate: row.checkOutDate,
    adults: row.adults,
    children: row.children,
    keyCardsIssued: row.keyCardsIssued,
    notes: row.notes ?? undefined,
    lastConfirmationSentAt: row.lastConfirmationSentAt?.toISOString() ?? undefined,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    updatedBy: row.updatedBy ?? "System",
  };
}

function mapFolio(row: typeof schema.folios.$inferSelect): Folio {
  return {
    id: row.id,
    reservationId: row.reservationId,
    subtotal: Number(row.subtotal),
    taxTotal: Number(row.taxTotal),
    chargesTotal: Number(row.chargesTotal),
    total: Number(row.total),
    amountPaid: Number(row.amountPaid),
    balanceDue: Number(row.balanceDue),
    creditNote: row.creditNote ?? undefined,
  };
}

function mapFolioCharge(row: typeof schema.folioCharges.$inferSelect): FolioCharge {
  return {
    id: row.id,
    folioId: row.folioId,
    description: row.description,
    amount: Number(row.amount),
    createdAt: row.createdAt.toISOString(),
  };
}

function mapPayment(row: typeof schema.payments.$inferSelect): Payment {
  return {
    id: row.id,
    folioId: row.folioId,
    method: row.method as PaymentMethod,
    amount: Number(row.amount),
    reference: row.reference ?? undefined,
    createdAt: row.createdAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// NeonPmsRepository
// ---------------------------------------------------------------------------

export class NeonPmsRepository implements PmsRepository {
  private readonly hotelId: string;

  constructor(hotelId: string) {
    this.hotelId = hotelId;
  }

  // -------------------------------------------------------------------------
  // Dashboard
  // -------------------------------------------------------------------------

  async getDashboardSnapshot(): Promise<DashboardSnapshot> {
    const db = getDb();
    const today = dateOnly(new Date());

    const [allRooms, allReservations, allFolios] = await Promise.all([
      db.query.rooms.findMany({ where: eq(schema.rooms.hotelId, this.hotelId) }),
      db.query.reservations.findMany({ where: eq(schema.reservations.hotelId, this.hotelId) }),
      db.query.folios.findMany({ where: eq(schema.folios.hotelId, this.hotelId) }),
    ]);

    const operationalRooms = allRooms.filter(
      (r) => r.status !== "out_of_order" && r.status !== "out_of_service",
    );
    const occupiedRooms = allRooms.filter((r) => r.status === "occupied");
    const occupancyPercent =
      operationalRooms.length === 0
        ? 0
        : Math.round((occupiedRooms.length / operationalRooms.length) * 100);

    // Expected arrivals today (confirmed, not yet checked in)
    const checkInsToday = allReservations.filter(
      (r) => r.status === "confirmed" && r.checkInDate === today,
    ).length;

    // Expected departures today (checked in, due to check out today)
    const checkOutsToday = allReservations.filter(
      (r) => r.status === "checked_in" && r.checkOutDate === today,
    ).length;

    const pendingDues = allFolios.reduce((sum, f) => sum + Number(f.balanceDue), 0);

    const dirtyRooms = allRooms.filter((r) => r.status === "dirty").length;
    const arrivalsPending = allReservations.filter(
      (r) => r.status === "confirmed" && r.checkInDate <= today,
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
        { label: "Available", value: allRooms.filter((r) => r.status === "available").length },
        { label: "Occupied", value: occupiedRooms.length },
        { label: "Dirty", value: dirtyRooms },
        {
          label: "Out of Service",
          value: allRooms.filter((r) => r.status === "out_of_order" || r.status === "out_of_service")
            .length,
        },
      ],
      alerts: alerts.length > 0 ? alerts : ["All operations are stable."],
    };
  }

  // -------------------------------------------------------------------------
  // Reservations
  // -------------------------------------------------------------------------

  async listReservations(): Promise<ReservationRow[]> {
    const db = getDb();
    const rows = await db.query.reservations.findMany({
      where: eq(schema.reservations.hotelId, this.hotelId),
      with: { guest: true, room: { with: { roomType: true } } },
      orderBy: (r, { desc }) => [desc(r.checkInDate)],
    });

    const roomTypeIds = [...new Set(rows.map((r) => r.roomTypeId).filter(Boolean))] as string[];
    const reservationIds = rows.map((r) => r.id);

    const [roomTypeRows, folioRows] = await Promise.all([
      roomTypeIds.length > 0
        ? db.query.roomTypes.findMany({ where: (rt, { inArray }) => inArray(rt.id, roomTypeIds) })
        : Promise.resolve([]),
      reservationIds.length > 0
        ? db.query.folios.findMany({ where: (f, { inArray }) => inArray(f.reservationId, reservationIds) })
        : Promise.resolve([]),
    ]);

    const roomTypeMap = new Map(roomTypeRows.map((rt) => [rt.id, mapRoomType(rt)]));
    const folioMap = new Map(folioRows.map((f) => [f.reservationId, mapFolio(f)]));

    return rows.map((row) => {
      const mappedRoom = row.room ? mapRoom(row.room) : undefined;
      return {
        reservation: mapReservation(row),
        guest: mapGuest(row.guest),
        room: mappedRoom,
        roomType: mappedRoom ? mappedRoom.roomType : (row.roomTypeId ? roomTypeMap.get(row.roomTypeId) : undefined),
        folio: folioMap.get(row.id),
      };
    });
  }

  async createReservation(input: CreateReservationInput): Promise<Reservation> {
    const db = getDb();
    const actor = input.createdBy?.trim() || "Reservations Desk";
    const now = new Date();

    // Resolve room type — use provided or fall back to first available
    let roomTypeId = input.roomTypeId ?? null;
    let roomTypeRate = 0;
    if (roomTypeId) {
      const rt = await db.query.roomTypes.findFirst({
        where: and(eq(schema.roomTypes.id, roomTypeId), eq(schema.roomTypes.hotelId, this.hotelId)),
      });
      if (!rt) throw new Error("Room type not found.");
      roomTypeRate = Number(rt.baseRate);
    } else {
      const rt = await db.query.roomTypes.findFirst({
        where: eq(schema.roomTypes.hotelId, this.hotelId),
        orderBy: (t, { asc }) => [asc(t.createdAt)],
      });
      if (rt) { roomTypeId = rt.id; roomTypeRate = Number(rt.baseRate); }
    }
    const effectiveRate = input.rateOverride != null && input.rateOverride > 0 ? input.rateOverride : roomTypeRate;

    // Upsert guest — match by phone if provided, otherwise always create a new record
    let guest = input.phone
      ? await db.query.guests.findFirst({
          where: and(
            eq(schema.guests.hotelId, this.hotelId),
            eq(schema.guests.phone, input.phone),
          ),
        })
      : undefined;

    if (!guest) {
      const [inserted] = await db
        .insert(schema.guests)
        .values({
          hotelId: this.hotelId,
          fullName: input.guestName,
          phone: input.phone ?? null,
        })
        .returning();
      guest = inserted;
    } else {
      // Update name in case it changed since last stay
      await db
        .update(schema.guests)
        .set({ fullName: input.guestName, updatedAt: new Date() })
        .where(and(eq(schema.guests.id, guest.id), eq(schema.guests.hotelId, this.hotelId)));
    }

    const [reservation] = await db
      .insert(schema.reservations)
      .values({
        hotelId: this.hotelId,
        guestId: guest.id,
        roomTypeId: roomTypeId,
        status: "confirmed",
        depositStatus: input.depositStatus,
        source: input.source,
        commissionPercent: "0",
        rateOverride: input.rateOverride != null ? String(input.rateOverride) : null,
        checkInDate: input.checkInDate,
        checkOutDate: input.checkOutDate,
        adults: input.adults,
        children: input.children,
        notes: input.notes ?? null,
        createdBy: actor,
        updatedBy: actor,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    // Create estimated folio immediately so deposits can be tracked
    if (effectiveRate > 0) {
      const nights = nightsBetween(input.checkInDate, input.checkOutDate);
      const subtotal = nights * effectiveRate;
      const taxTotal = Math.round(subtotal * TAX_RATE);
      const total = subtotal + taxTotal;
      await db.insert(schema.folios).values({
        hotelId: this.hotelId,
        reservationId: reservation.id,
        subtotal: String(subtotal),
        taxTotal: String(taxTotal),
        total: String(total),
        amountPaid: "0",
        balanceDue: String(total),
      });
    }

    await db.insert(schema.reservationAuditEvents).values({
      hotelId: this.hotelId,
      reservationId: reservation.id,
      actor,
      action: "created",
      summary: "Reservation created as confirmed.",
    });

    return mapReservation(reservation);
  }

  async updateReservation(input: UpdateReservationInput): Promise<Reservation> {
    const db = getDb();
    const actor = input.createdBy?.trim() || "Reservations Desk";

    const existing = await db.query.reservations.findFirst({
      where: and(
        eq(schema.reservations.id, input.reservationId),
        eq(schema.reservations.hotelId, this.hotelId),
      ),
      with: { guest: true },
    });

    if (!existing) throw new Error("Reservation not found.");
    if (existing.status === "checked_out" || existing.status === "cancelled") {
      throw new Error("This reservation can no longer be edited.");
    }

    // Update guest info
    await db
      .update(schema.guests)
      .set({ fullName: input.guestName, phone: input.phone ?? null, updatedAt: new Date() })
      .where(eq(schema.guests.id, existing.guestId));

    const [updated] = await db
      .update(schema.reservations)
      .set({
        source: input.source,
        depositStatus: input.depositStatus,
        checkInDate: input.checkInDate,
        checkOutDate: input.checkOutDate,
        adults: input.adults,
        children: input.children,
        notes: input.notes ?? null,
        rateOverride: input.rateOverride != null ? String(input.rateOverride) : null,
        updatedBy: actor,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.reservations.id, input.reservationId),
          eq(schema.reservations.hotelId, this.hotelId),
        ),
      )
      .returning();

    // Recalculate folio if reservation is still in confirmed state (not yet checked in)
    if (existing.status === "confirmed") {
      const roomTypeId = existing.roomTypeId;
      let roomTypeRate = 0;
      if (roomTypeId) {
        const rt = await db.query.roomTypes.findFirst({
          where: and(eq(schema.roomTypes.id, roomTypeId), eq(schema.roomTypes.hotelId, this.hotelId)),
        });
        if (rt) roomTypeRate = Number(rt.baseRate);
      }
      const effectiveRate = input.rateOverride != null && input.rateOverride > 0 ? input.rateOverride : roomTypeRate;
      if (effectiveRate > 0) {
        const nights = nightsBetween(input.checkInDate, input.checkOutDate);
        const subtotal = nights * effectiveRate;
        const taxTotal = Math.round(subtotal * TAX_RATE);
        const existingFolio = await db.query.folios.findFirst({
          where: and(
            eq(schema.folios.reservationId, input.reservationId),
            eq(schema.folios.hotelId, this.hotelId),
          ),
        });
        if (existingFolio) {
          const chargesTotal = Number(existingFolio.chargesTotal ?? 0);
          const amountPaid = Number(existingFolio.amountPaid ?? 0);
          const total = subtotal + taxTotal + chargesTotal;
          const balanceDue = Math.max(0, total - amountPaid);
          await db
            .update(schema.folios)
            .set({
              subtotal: String(subtotal),
              taxTotal: String(taxTotal),
              total: String(total),
              balanceDue: String(balanceDue),
              updatedAt: new Date(),
            })
            .where(eq(schema.folios.id, existingFolio.id));
        } else {
          const total = subtotal + taxTotal;
          await db.insert(schema.folios).values({
            hotelId: this.hotelId,
            reservationId: input.reservationId,
            subtotal: String(subtotal),
            taxTotal: String(taxTotal),
            total: String(total),
            amountPaid: "0",
            balanceDue: String(total),
          });
        }
      }
    }

    await db.insert(schema.reservationAuditEvents).values({
      hotelId: this.hotelId,
      reservationId: input.reservationId,
      actor,
      action: "updated",
      summary: "Reservation details updated.",
    });

    return mapReservation(updated);
  }

  async cancelReservation(reservationId: string): Promise<void> {
    const db = getDb();
    await db
      .update(schema.reservations)
      .set({ status: "cancelled", updatedBy: "Reservations Desk", updatedAt: new Date() })
      .where(
        and(
          eq(schema.reservations.id, reservationId),
          eq(schema.reservations.hotelId, this.hotelId),
          ne(schema.reservations.status, "checked_in"),
          ne(schema.reservations.status, "checked_out"),
        ),
      );

    await db.insert(schema.reservationAuditEvents).values({
      hotelId: this.hotelId,
      reservationId,
      actor: "Reservations Desk",
      action: "cancelled",
      summary: "Reservation cancelled.",
    });
  }

  async reinstateReservation(reservationId: string): Promise<void> {
    const db = getDb();
    const today = dateOnly(new Date());

    const reservation = await db.query.reservations.findFirst({
      where: and(
        eq(schema.reservations.id, reservationId),
        eq(schema.reservations.hotelId, this.hotelId),
        eq(schema.reservations.status, "cancelled"),
      ),
    });

    if (!reservation) return;

    // Per-room-type capacity check
    const roomTypeId = reservation.roomTypeId;
    if (roomTypeId) {
      const roomsOfType = await db.query.rooms.findMany({
        where: and(
          eq(schema.rooms.hotelId, this.hotelId),
          eq(schema.rooms.roomTypeId, roomTypeId),
        ),
      });
      const operationalCount = roomsOfType.filter(
        (r) => r.isActive && r.status !== "out_of_order" && r.status !== "out_of_service",
      ).length;

      const overlapping = await db.query.reservations.findMany({
        where: and(
          eq(schema.reservations.hotelId, this.hotelId),
          eq(schema.reservations.roomTypeId, roomTypeId),
          ne(schema.reservations.id, reservationId),
          ne(schema.reservations.status, "cancelled"),
          ne(schema.reservations.status, "no_show"),
          ne(schema.reservations.status, "checked_out"),
          lt(schema.reservations.checkInDate, reservation.checkOutDate),
          gt(schema.reservations.checkOutDate, reservation.checkInDate),
        ),
      });

      if (overlapping.length >= operationalCount) {
        throw new Error(
          `Cannot reinstate: the room type is fully booked for those dates.`,
        );
      }
    }

    await db
      .update(schema.reservations)
      .set({ status: "confirmed", updatedBy: "Reservations Desk", updatedAt: new Date() })
      .where(eq(schema.reservations.id, reservationId));

    await db.insert(schema.reservationAuditEvents).values({
      hotelId: this.hotelId,
      reservationId,
      actor: "Reservations Desk",
      action: "reinstated",
      summary: "Reservation reinstated from cancelled.",
    });
  }

  async markReservationNoShow(reservationId: string): Promise<void> {
    const db = getDb();
    const result = await db
      .update(schema.reservations)
      .set({ status: "no_show", updatedBy: "Reservations Desk", updatedAt: new Date() })
      .where(
        and(
          eq(schema.reservations.id, reservationId),
          eq(schema.reservations.hotelId, this.hotelId),
          eq(schema.reservations.status, "confirmed"),
        ),
      )
      .returning({ id: schema.reservations.id });

    if (result.length === 0) return;

    // Void the folio — no revenue realised for a no-show
    await db
      .update(schema.folios)
      .set({ balanceDue: "0", updatedAt: new Date() })
      .where(
        and(
          eq(schema.folios.reservationId, reservationId),
          eq(schema.folios.hotelId, this.hotelId),
        ),
      );

    await db.insert(schema.reservationAuditEvents).values({
      hotelId: this.hotelId,
      reservationId,
      actor: "Reservations Desk",
      action: "no_show",
      summary: "Reservation marked as no-show. Folio voided.",
    });
  }

  async markDepositPaid(reservationId: string): Promise<void> {
    const db = getDb();
    await db
      .update(schema.reservations)
      .set({ depositStatus: "paid", updatedBy: "Reservations Desk", updatedAt: new Date() })
      .where(
        and(
          eq(schema.reservations.id, reservationId),
          eq(schema.reservations.hotelId, this.hotelId),
        ),
      );

    await db.insert(schema.reservationAuditEvents).values({
      hotelId: this.hotelId,
      reservationId,
      actor: "Reservations Desk",
      action: "deposit_paid",
      summary: "Deposit marked as paid.",
    });
  }

  async bulkMarkNoShow(reservationIds: string[], actor = "Reservations Desk"): Promise<number> {
    if (reservationIds.length === 0) return 0;
    const db = getDb();
    let updated = 0;

    for (const id of reservationIds) {
      const result = await db
        .update(schema.reservations)
        .set({ status: "no_show", updatedBy: actor, updatedAt: new Date() })
        .where(
          and(
            eq(schema.reservations.id, id),
            eq(schema.reservations.hotelId, this.hotelId),
            eq(schema.reservations.status, "confirmed"),
          ),
        )
        .returning({ id: schema.reservations.id });

      if (result.length > 0) {
        await db.insert(schema.reservationAuditEvents).values({
          hotelId: this.hotelId,
          reservationId: id,
          actor,
          action: "no_show",
          summary: "Marked as no-show in bulk action.",
        });
        updated++;
      }
    }

    return updated;
  }

  async sendReservationConfirmations(
    reservationIds: string[],
    actor = "Reservations Desk",
  ): Promise<number> {
    if (reservationIds.length === 0) return 0;
    const db = getDb();
    const now = new Date();
    let sent = 0;

    for (const id of reservationIds) {
      const result = await db
        .update(schema.reservations)
        .set({ lastConfirmationSentAt: now, updatedAt: now, updatedBy: actor })
        .where(
          and(
            eq(schema.reservations.id, id),
            eq(schema.reservations.hotelId, this.hotelId),
            ne(schema.reservations.status, "cancelled"),
            ne(schema.reservations.status, "no_show"),
          ),
        )
        .returning({ id: schema.reservations.id });

      if (result.length > 0) {
        await db.insert(schema.reservationAuditEvents).values({
          hotelId: this.hotelId,
          reservationId: id,
          actor,
          action: "confirmation_sent",
          summary: "Guest confirmation queued for SMS/WhatsApp delivery.",
        });
        sent++;
      }
    }

    return sent;
  }

  async listReservationAuditEvents(reservationId: string): Promise<ReservationAuditEvent[]> {
    const db = getDb();
    const rows = await db.query.reservationAuditEvents.findMany({
      where: and(
        eq(schema.reservationAuditEvents.reservationId, reservationId),
        eq(schema.reservationAuditEvents.hotelId, this.hotelId),
      ),
      orderBy: (e, { desc }) => [desc(e.createdAt)],
    });

    return rows.map((row) => ({
      id: row.id,
      reservationId: row.reservationId,
      actor: row.actor,
      action: row.action,
      summary: row.summary,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async batchListReservationAuditEvents(
    reservationIds: string[],
  ): Promise<Record<string, ReservationAuditEvent[]>> {
    if (reservationIds.length === 0) return {};
    const db = getDb();
    const rows = await db.query.reservationAuditEvents.findMany({
      where: and(
        eq(schema.reservationAuditEvents.hotelId, this.hotelId),
        inArray(schema.reservationAuditEvents.reservationId, reservationIds),
      ),
      orderBy: (e, { desc }) => [desc(e.createdAt)],
    });

    const result: Record<string, ReservationAuditEvent[]> = {};
    for (const row of rows) {
      const mapped: ReservationAuditEvent = {
        id: row.id,
        reservationId: row.reservationId,
        actor: row.actor,
        action: row.action,
        summary: row.summary,
        createdAt: row.createdAt.toISOString(),
      };
      (result[row.reservationId] ??= []).push(mapped);
    }
    return result;
  }

  // -------------------------------------------------------------------------
  // Front desk
  // -------------------------------------------------------------------------

  async listArrivals(): Promise<ReservationRow[]> {
    const db = getDb();
    const today = dateOnly(new Date());
    const rows = await db.query.reservations.findMany({
      where: and(
        eq(schema.reservations.hotelId, this.hotelId),
        eq(schema.reservations.status, "confirmed"),
        eq(schema.reservations.checkInDate, today),
      ),
      with: { guest: true },
    });

    // Fetch room types for each reservation
    const roomTypeIds = [...new Set(rows.map((r) => r.roomTypeId).filter(Boolean))] as string[];
    const roomTypeRows = roomTypeIds.length > 0
      ? await db.query.roomTypes.findMany({ where: (rt, { inArray }) => inArray(rt.id, roomTypeIds) })
      : [];
    const roomTypeMap = new Map(roomTypeRows.map((rt) => [rt.id, mapRoomType(rt)]));

    // Fetch folios for balance info
    const reservationIds = rows.map((r) => r.id);
    const folioRows = reservationIds.length > 0
      ? await db.query.folios.findMany({
          where: (f, { inArray }) => inArray(f.reservationId, reservationIds),
        })
      : [];
    const folioMap = new Map(folioRows.map((f) => [f.reservationId, mapFolio(f)]));

    return rows.map((row) => ({
      reservation: mapReservation(row),
      guest: mapGuest(row.guest),
      roomType: row.roomTypeId ? roomTypeMap.get(row.roomTypeId) : undefined,
      folio: folioMap.get(row.id),
    }));
  }

  async listInHouse(): Promise<ReservationRow[]> {
    const db = getDb();
    const rows = await db.query.reservations.findMany({
      where: and(
        eq(schema.reservations.hotelId, this.hotelId),
        eq(schema.reservations.status, "checked_in"),
      ),
      with: { guest: true, room: { with: { roomType: true } } },
    });

    const reservationIds = rows.map((r) => r.id);
    const folioRows = reservationIds.length > 0
      ? await db.query.folios.findMany({
          where: (f, { inArray }) => inArray(f.reservationId, reservationIds),
          with: { charges: { orderBy: (c, { asc }) => [asc(c.createdAt)] } },
        })
      : [];
    const folioMap = new Map(folioRows.map((f) => [f.reservationId, f]));

    return rows.map((row) => {
      const folioRaw = folioMap.get(row.id);
      return {
        reservation: mapReservation(row),
        guest: mapGuest(row.guest),
        room: row.room ? mapRoom(row.room) : undefined,
        folio: folioRaw ? mapFolio(folioRaw) : undefined,
        charges: folioRaw?.charges?.map(mapFolioCharge) ?? [],
      };
    });
  }

  async listAvailableRooms(roomTypeId?: string): Promise<Array<Room & { roomType: RoomType }>> {
    const db = getDb();
    const rows = await db.query.rooms.findMany({
      where: and(
        eq(schema.rooms.hotelId, this.hotelId),
        eq(schema.rooms.status, "available"),
        eq(schema.rooms.isActive, true),
        roomTypeId ? eq(schema.rooms.roomTypeId, roomTypeId) : undefined,
      ),
      with: { roomType: true },
      orderBy: (r, { asc }) => [asc(r.roomNumber)],
    });
    return rows.map(mapRoom);
  }

  async checkInReservation(input: CheckInInput): Promise<void> {
    const db = getDb();
    const { reservationId, roomId, keyCardsIssued, primaryIdType, primaryIdNumber, accompanyingGuests } = input;

    const reservation = await db.query.reservations.findFirst({
      where: and(
        eq(schema.reservations.id, reservationId),
        eq(schema.reservations.hotelId, this.hotelId),
        eq(schema.reservations.status, "confirmed"),
      ),
      with: { guest: true },
    });

    if (!reservation) throw new Error("Reservation not found or already processed.");

    const room = await db.query.rooms.findFirst({
      where: and(
        eq(schema.rooms.id, roomId),
        eq(schema.rooms.hotelId, this.hotelId),
        eq(schema.rooms.status, "available"),
      ),
      with: { roomType: true },
    });

    if (!room) throw new Error("Selected room is no longer available.");

    // Save primary guest ID if provided
    if (primaryIdType && primaryIdNumber) {
      await db
        .update(schema.guests)
        .set({ idType: primaryIdType, idNumber: primaryIdNumber, updatedAt: new Date() })
        .where(eq(schema.guests.id, reservation.guestId));
    }

    // Save accompanying guests
    if (accompanyingGuests.length > 0) {
      await db.insert(schema.accompanyingGuests).values(
        accompanyingGuests.map((ag) => ({
          hotelId: this.hotelId,
          reservationId,
          fullName: ag.fullName,
          idType: ag.idType ?? null,
          idNumber: ag.idNumber ?? null,
        })),
      );
    }

    // Assign room and check in
    await db
      .update(schema.reservations)
      .set({
        status: "checked_in",
        roomId,
        keyCardsIssued,
        updatedBy: "Front Desk",
        updatedAt: new Date(),
      })
      .where(eq(schema.reservations.id, reservationId));

    await db
      .update(schema.rooms)
      .set({ status: "occupied", updatedAt: new Date() })
      .where(eq(schema.rooms.id, roomId));

    // Finalize folio — use rate override if set, otherwise room type base rate
    const rate = reservation.rateOverride != null && Number(reservation.rateOverride) > 0
      ? Number(reservation.rateOverride)
      : Number(room.roomType.baseRate);
    const nights = nightsBetween(reservation.checkInDate, reservation.checkOutDate);
    const subtotal = nights * rate;
    const taxTotal = Math.round(subtotal * TAX_RATE);
    const total = subtotal + taxTotal;

    const existingFolio = await db.query.folios.findFirst({
      where: and(
        eq(schema.folios.reservationId, reservationId),
        eq(schema.folios.hotelId, this.hotelId),
      ),
    });

    if (existingFolio) {
      // Update folio with actual amounts; preserve already-paid deposits
      const amountPaid = Number(existingFolio.amountPaid);
      const balanceDue = Math.max(total - amountPaid, 0);
      await db
        .update(schema.folios)
        .set({
          subtotal: String(subtotal),
          taxTotal: String(taxTotal),
          total: String(total),
          balanceDue: String(balanceDue),
          updatedAt: new Date(),
        })
        .where(eq(schema.folios.id, existingFolio.id));
    } else {
      await db.insert(schema.folios).values({
        hotelId: this.hotelId,
        reservationId,
        subtotal: String(subtotal),
        taxTotal: String(taxTotal),
        total: String(total),
        amountPaid: "0",
        balanceDue: String(total),
      });
    }

    const extraNote = accompanyingGuests.length > 0
      ? ` ${accompanyingGuests.length} accompanying guest(s) registered.`
      : "";

    await db.insert(schema.reservationAuditEvents).values({
      hotelId: this.hotelId,
      reservationId,
      actor: "Front Desk",
      action: "checked_in",
      summary: `Guest checked in. Room ${room.roomNumber} assigned. ${keyCardsIssued} key card(s) issued.${extraNote}`,
    });
  }

  async checkOutReservation(reservationId: string): Promise<void> {
    const db = getDb();

    const reservation = await db.query.reservations.findFirst({
      where: and(
        eq(schema.reservations.id, reservationId),
        eq(schema.reservations.hotelId, this.hotelId),
        eq(schema.reservations.status, "checked_in"),
      ),
    });

    if (!reservation) return;

    await db
      .update(schema.reservations)
      .set({ status: "checked_out", updatedBy: "Front Desk", updatedAt: new Date() })
      .where(eq(schema.reservations.id, reservationId));

    if (reservation.roomId) {
      await db
        .update(schema.rooms)
        .set({ status: "dirty", updatedAt: new Date() })
        .where(eq(schema.rooms.id, reservation.roomId));
    }

    await db.insert(schema.reservationAuditEvents).values({
      hotelId: this.hotelId,
      reservationId,
      actor: "Front Desk",
      action: "checked_out",
      summary: "Guest checked out. Room marked dirty.",
    });
  }

  // -------------------------------------------------------------------------
  // Rooms
  // -------------------------------------------------------------------------

  async listRooms(): Promise<Array<Room & { roomType: RoomType }>> {
    const db = getDb();
    const rows = await db.query.rooms.findMany({
      where: eq(schema.rooms.hotelId, this.hotelId),
      with: { roomType: true },
      orderBy: (r, { asc }) => [asc(r.roomNumber)],
    });

    return rows.map(mapRoom);
  }

  async markRoomAsCleaned(roomId: string): Promise<void> {
    const db = getDb();
    await db
      .update(schema.rooms)
      .set({ status: "available", updatedAt: new Date() })
      .where(
        and(
          eq(schema.rooms.id, roomId),
          eq(schema.rooms.hotelId, this.hotelId),
          eq(schema.rooms.status, "dirty"),
        ),
      );
  }

  // -------------------------------------------------------------------------
  // Billing
  // -------------------------------------------------------------------------

  async listFolios(): Promise<FolioRow[]> {
    const db = getDb();
    const rows = await db.query.folios.findMany({
      where: eq(schema.folios.hotelId, this.hotelId),
      with: {
        reservation: { with: { guest: true } },
        payments: { orderBy: (p, { asc }) => [asc(p.createdAt)] },
        charges: { orderBy: (c, { asc }) => [asc(c.createdAt)] },
      },
    });

    return rows.map((row) => ({
      folio: mapFolio(row),
      reservation: mapReservation(row.reservation),
      guest: mapGuest(row.reservation.guest),
      payments: row.payments.map(mapPayment),
      charges: row.charges.map(mapFolioCharge),
    }));
  }

  async getInvoiceData(folioId: string): Promise<FolioRow | null> {
    const db = getDb();
    const row = await db.query.folios.findFirst({
      where: and(eq(schema.folios.id, folioId), eq(schema.folios.hotelId, this.hotelId)),
      with: {
        reservation: { with: { guest: true } },
        payments: { orderBy: (p, { asc }) => [asc(p.createdAt)] },
        charges: { orderBy: (c, { asc }) => [asc(c.createdAt)] },
      },
    });
    if (!row) return null;
    return {
      folio: mapFolio(row),
      reservation: mapReservation(row.reservation),
      guest: mapGuest(row.reservation.guest),
      payments: row.payments.map(mapPayment),
      charges: row.charges.map(mapFolioCharge),
    };
  }

  async getReceiptData(paymentId: string): Promise<import("@/lib/pms/types").ReceiptData | null> {
    const db = getDb();
    const row = await db.query.payments.findFirst({
      where: and(eq(schema.payments.id, paymentId), eq(schema.payments.hotelId, this.hotelId)),
      with: {
        folio: {
          with: {
            reservation: { with: { guest: true } },
          },
        },
      },
    });
    if (!row) return null;
    return {
      payment: mapPayment(row),
      folio: mapFolio(row.folio),
      reservation: mapReservation(row.folio.reservation),
      guest: mapGuest(row.folio.reservation.guest),
    };
  }

  async listGuestProfiles(): Promise<GuestProfile[]> {
    const db = getDb();
    const today = dateOnly(new Date());

    const guestRows = await db.query.guests.findMany({
      where: eq(schema.guests.hotelId, this.hotelId),
      with: {
        reservations: {
          with: { folios: true },
          orderBy: (r, { desc }) => [desc(r.checkInDate)],
        },
      },
      orderBy: (g, { asc }) => [asc(g.fullName)],
    });

    return guestRows.map((g) => {
      const reservations = g.reservations;

      const visitCount = reservations.filter(
        (r) => r.status === "checked_out" || r.status === "checked_in",
      ).length;

      const totalNights = reservations
        .filter((r) => r.status === "checked_out" || r.status === "checked_in")
        .reduce((sum, r) => sum + nightsBetween(r.checkInDate, r.checkOutDate), 0);

      const totalSpent = reservations.reduce((sum, r) => {
        const folio = r.folios[0];
        return sum + (folio ? Number(folio.amountPaid) : 0);
      }, 0);

      const stays = reservations.filter(
        (r) => r.status !== "cancelled" && r.status !== "no_show",
      );
      const firstStay = stays.length > 0 ? stays[stays.length - 1].checkInDate : undefined;
      const lastStay = stays.length > 0 ? stays[0].checkInDate : undefined;

      let currentStatus: GuestProfile["currentStatus"] = null;
      if (reservations.some((r) => r.status === "checked_in")) {
        currentStatus = "in_house";
      } else if (reservations.some((r) => r.status === "confirmed" && r.checkInDate >= today)) {
        currentStatus = "upcoming";
      } else if (reservations.some((r) => r.status === "checked_out" || r.status === "no_show")) {
        currentStatus = "past";
      }

      const reservationSummaries: GuestReservationSummary[] = reservations.map((r) => ({
        id: r.id,
        checkInDate: r.checkInDate,
        checkOutDate: r.checkOutDate,
        nights: nightsBetween(r.checkInDate, r.checkOutDate),
        status: r.status as GuestProfile["reservations"][number]["status"],
        source: r.source,
        depositStatus: r.depositStatus as DepositStatus,
        amountPaid: r.folios[0] ? Number(r.folios[0].amountPaid) : 0,
        balanceDue: r.folios[0] ? Number(r.folios[0].balanceDue) : 0,
      }));

      return {
        guest: mapGuest(g),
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

  async updateGuest(input: UpdateGuestInput): Promise<void> {
    const db = getDb();
    await db
      .update(schema.guests)
      .set({
        fullName: input.fullName,
        phone: input.phone ?? null,
        email: input.email ?? null,
        nationality: input.nationality ?? null,
        idType: input.idType ?? null,
        idNumber: input.idNumber ?? null,
        notes: input.notes ?? null,
        updatedAt: new Date(),
      })
      .where(and(eq(schema.guests.id, input.guestId), eq(schema.guests.hotelId, this.hotelId)));
  }

  async flagGuest(guestId: string, flag: GuestFlag, value: boolean): Promise<void> {
    const db = getDb();
    await db
      .update(schema.guests)
      .set({
        ...(flag === "vip" ? { isVip: value } : { isBlacklisted: value }),
        updatedAt: new Date(),
      })
      .where(and(eq(schema.guests.id, guestId), eq(schema.guests.hotelId, this.hotelId)));
  }

  async collectPayment(folioId: string, amount: number, method: PaymentMethod, reference?: string): Promise<void> {
    const db = getDb();

    const folio = await db.query.folios.findFirst({
      where: and(eq(schema.folios.id, folioId), eq(schema.folios.hotelId, this.hotelId)),
    });

    if (!folio || amount <= 0) return;

    const applied = Math.min(amount, Number(folio.balanceDue));
    if (applied <= 0) return;

    await db.insert(schema.payments).values({
      hotelId: this.hotelId,
      folioId,
      method,
      amount: String(applied),
      reference: reference || null,
    });

    const newPaid = Number(folio.amountPaid) + applied;
    const newBalance = Math.max(Number(folio.total) - newPaid, 0);

    await db
      .update(schema.folios)
      .set({
        amountPaid: String(newPaid),
        balanceDue: String(newBalance),
        updatedAt: new Date(),
      })
      .where(eq(schema.folios.id, folioId));
  }

  async addFolioCharge(folioId: string, description: string, amount: number): Promise<void> {
    const db = getDb();

    const folio = await db.query.folios.findFirst({
      where: and(eq(schema.folios.id, folioId), eq(schema.folios.hotelId, this.hotelId)),
    });
    if (!folio || amount <= 0) return;

    await db.insert(schema.folioCharges).values({
      hotelId: this.hotelId,
      folioId,
      description: description.trim(),
      amount: String(amount),
    });

    const newChargesTotal = Number(folio.chargesTotal) + amount;
    const newTotal = Number(folio.subtotal) + Number(folio.taxTotal) + newChargesTotal;
    const newBalance = Math.max(newTotal - Number(folio.amountPaid), 0);

    await db
      .update(schema.folios)
      .set({
        chargesTotal: String(newChargesTotal),
        total: String(newTotal),
        balanceDue: String(newBalance),
        updatedAt: new Date(),
      })
      .where(eq(schema.folios.id, folioId));
  }

  async checkOutOnCredit(reservationId: string, creditNote: string): Promise<void> {
    const db = getDb();

    const reservation = await db.query.reservations.findFirst({
      where: and(
        eq(schema.reservations.id, reservationId),
        eq(schema.reservations.hotelId, this.hotelId),
        eq(schema.reservations.status, "checked_in"),
      ),
    });
    if (!reservation) return;

    await db
      .update(schema.reservations)
      .set({ status: "checked_out", updatedBy: "Front Desk", updatedAt: new Date() })
      .where(eq(schema.reservations.id, reservationId));

    if (reservation.roomId) {
      await db
        .update(schema.rooms)
        .set({ status: "dirty", updatedAt: new Date() })
        .where(eq(schema.rooms.id, reservation.roomId));
    }

    await db
      .update(schema.folios)
      .set({ creditNote: creditNote.trim(), updatedAt: new Date() })
      .where(
        and(
          eq(schema.folios.reservationId, reservationId),
          eq(schema.folios.hotelId, this.hotelId),
        ),
      );

    await db.insert(schema.reservationAuditEvents).values({
      hotelId: this.hotelId,
      reservationId,
      actor: "Front Desk",
      action: "checked_out_on_credit",
      summary: `Guest checked out on credit. Note: ${creditNote.trim()}`,
    });
  }

  // Rooms management

  async listRoomTypes(): Promise<RoomType[]> {
    const db = getDb();
    const rows = await db.query.roomTypes.findMany({
      where: eq(schema.roomTypes.hotelId, this.hotelId),
      orderBy: (t, { asc }) => [asc(t.name)],
    });
    return rows.map(mapRoomType);
  }

  async createRoomType(input: { name: string; baseRate: number; maxOccupancy: number }): Promise<RoomType> {
    const db = getDb();
    const [row] = await db
      .insert(schema.roomTypes)
      .values({
        hotelId: this.hotelId,
        name: input.name,
        baseRate: String(input.baseRate),
        maxOccupancy: input.maxOccupancy,
      })
      .returning();
    return mapRoomType(row);
  }

  async updateRoomType(input: { roomTypeId: string; name: string; baseRate: number; maxOccupancy: number }): Promise<void> {
    const db = getDb();
    await db
      .update(schema.roomTypes)
      .set({
        name: input.name,
        baseRate: String(input.baseRate),
        maxOccupancy: input.maxOccupancy,
        updatedAt: new Date(),
      })
      .where(and(eq(schema.roomTypes.id, input.roomTypeId), eq(schema.roomTypes.hotelId, this.hotelId)));
  }

  async deleteRoomType(roomTypeId: string): Promise<void> {
    const db = getDb();
    const usedBy = await db.query.rooms.findFirst({
      where: and(eq(schema.rooms.roomTypeId, roomTypeId), eq(schema.rooms.hotelId, this.hotelId)),
    });
    if (usedBy) {
      throw new Error("Cannot delete room type: one or more rooms still use this type.");
    }
    await db
      .delete(schema.roomTypes)
      .where(and(eq(schema.roomTypes.id, roomTypeId), eq(schema.roomTypes.hotelId, this.hotelId)));
  }

  async createRoom(input: { roomNumber: string; roomTypeId: string; floorLabel?: string; bedType?: string; isSmoking?: boolean }): Promise<Room> {
    const db = getDb();
    const [row] = await db
      .insert(schema.rooms)
      .values({
        hotelId: this.hotelId,
        roomNumber: input.roomNumber,
        roomTypeId: input.roomTypeId,
        floorLabel: input.floorLabel ?? null,
        bedType: input.bedType ?? null,
        isSmoking: input.isSmoking ?? false,
        status: "available",
        isActive: true,
      })
      .returning();
    const roomType = await db.query.roomTypes.findFirst({
      where: eq(schema.roomTypes.id, row.roomTypeId),
    });
    if (!roomType) throw new Error("Room type not found.");
    return { ...mapRoom({ ...row, roomType }) };
  }

  async updateRoom(input: { roomId: string; roomNumber: string; roomTypeId: string; floorLabel?: string; bedType?: string; isSmoking?: boolean }): Promise<void> {
    const db = getDb();
    await db
      .update(schema.rooms)
      .set({
        roomNumber: input.roomNumber,
        roomTypeId: input.roomTypeId,
        floorLabel: input.floorLabel ?? null,
        bedType: input.bedType ?? null,
        isSmoking: input.isSmoking ?? false,
        updatedAt: new Date(),
      })
      .where(and(eq(schema.rooms.id, input.roomId), eq(schema.rooms.hotelId, this.hotelId)));
  }

  async setRoomStatus(roomId: string, status: RoomStatus): Promise<void> {
    const db = getDb();
    await db
      .update(schema.rooms)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(schema.rooms.id, roomId), eq(schema.rooms.hotelId, this.hotelId)));
  }

  async toggleRoomActive(roomId: string, isActive: boolean, reason?: string): Promise<void> {
    const db = getDb();
    const room = await db.query.rooms.findFirst({
      where: and(eq(schema.rooms.id, roomId), eq(schema.rooms.hotelId, this.hotelId)),
    });
    if (!room) return;
    if (!isActive && room.status === "occupied") {
      throw new Error("Cannot put an occupied room out of service.");
    }
    await db
      .update(schema.rooms)
      .set({
        isActive,
        status: isActive ? "available" : "out_of_service",
        outOfServiceReason: isActive ? null : (reason ?? null),
        updatedAt: new Date(),
      })
      .where(and(eq(schema.rooms.id, roomId), eq(schema.rooms.hotelId, this.hotelId)));
  }

  async mergeGuests(targetGuestId: string, sourceGuestId: string): Promise<void> {
    if (targetGuestId === sourceGuestId) return;
    const db = getDb();
    await db.transaction(async (tx) => {
      // Reassign all reservations from source → target (hotelId guard prevents cross-hotel mutations)
      await tx
        .update(schema.reservations)
        .set({ guestId: targetGuestId, updatedAt: new Date() })
        .where(
          and(
            eq(schema.reservations.guestId, sourceGuestId),
            eq(schema.reservations.hotelId, this.hotelId),
          ),
        );
      // Delete source guest — safe now that no reservations reference it
      await tx
        .delete(schema.guests)
        .where(
          and(
            eq(schema.guests.id, sourceGuestId),
            eq(schema.guests.hotelId, this.hotelId),
          ),
        );
    });
  }
}
