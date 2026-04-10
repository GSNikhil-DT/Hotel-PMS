import { and, eq, gt, lt, ne, sql } from "drizzle-orm";

import { getDb } from "@/db/client";
import * as schema from "@/db/schema";
import type {
  CreateReservationInput,
  DashboardSnapshot,
  DepositStatus,
  Folio,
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

function mapRoom(
  row: typeof schema.rooms.$inferSelect & { roomType: typeof schema.roomTypes.$inferSelect },
): Room & { roomType: RoomType } {
  return {
    id: row.id,
    roomNumber: row.roomNumber,
    roomTypeId: row.roomTypeId,
    floorLabel: row.floorLabel ?? undefined,
    status: row.status,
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
    roomId: row.roomId ?? undefined,
    status: row.status,
    depositStatus: row.depositStatus as DepositStatus,
    source: row.source,
    commissionPercent: Number(row.commissionPercent),
    checkInDate: row.checkInDate,
    checkOutDate: row.checkOutDate,
    adults: row.adults,
    children: row.children,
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
    total: Number(row.total),
    amountPaid: Number(row.amountPaid),
    balanceDue: Number(row.balanceDue),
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

    const checkInsToday = allReservations.filter(
      (r) => r.status === "checked_in" && r.checkInDate === today,
    ).length;

    const checkOutsToday = allReservations.filter(
      (r) => r.status === "checked_out" && r.checkOutDate === today,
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

    return rows.map((row) => ({
      reservation: mapReservation(row),
      guest: mapGuest(row.guest),
      room: row.room ? mapRoom(row.room) : undefined,
    }));
  }

  async createReservation(input: CreateReservationInput): Promise<Reservation> {
    const db = getDb();
    const actor = input.createdBy?.trim() || "Reservations Desk";
    const now = new Date();

    // Upsert guest
    let guest = await db.query.guests.findFirst({
      where: and(
        eq(schema.guests.hotelId, this.hotelId),
        input.phone ? eq(schema.guests.phone, input.phone) : sql`false`,
      ),
    });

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
    }

    const [reservation] = await db
      .insert(schema.reservations)
      .values({
        hotelId: this.hotelId,
        guestId: guest.id,
        status: "confirmed",
        depositStatus: input.depositStatus,
        source: input.source,
        commissionPercent: "0",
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

    // Capacity check
    const allRooms = await db.query.rooms.findMany({
      where: eq(schema.rooms.hotelId, this.hotelId),
    });
    const operationalCount = allRooms.filter(
      (r) => r.status !== "out_of_order" && r.status !== "out_of_service",
    ).length;

    const overlapping = await db.query.reservations.findMany({
      where: and(
        eq(schema.reservations.hotelId, this.hotelId),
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
        `Cannot reinstate: capacity exceeded by ${overlapping.length - operationalCount + 1} room(s) for those dates.`,
      );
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
    await db
      .update(schema.reservations)
      .set({ status: "no_show", updatedBy: "Reservations Desk", updatedAt: new Date() })
      .where(
        and(
          eq(schema.reservations.id, reservationId),
          eq(schema.reservations.hotelId, this.hotelId),
          eq(schema.reservations.status, "confirmed"),
        ),
      );

    await db.insert(schema.reservationAuditEvents).values({
      hotelId: this.hotelId,
      reservationId,
      actor: "Reservations Desk",
      action: "no_show",
      summary: "Reservation marked as no-show.",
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

  // -------------------------------------------------------------------------
  // Front desk
  // -------------------------------------------------------------------------

  async listArrivals(): Promise<ReservationRow[]> {
    const db = getDb();
    const rows = await db.query.reservations.findMany({
      where: and(
        eq(schema.reservations.hotelId, this.hotelId),
        eq(schema.reservations.status, "confirmed"),
      ),
      with: { guest: true, room: true },
    });

    return rows.map((row) => ({
      reservation: mapReservation(row),
      guest: mapGuest(row.guest),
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

    return rows.map((row) => ({
      reservation: mapReservation(row),
      guest: mapGuest(row.guest),
      room: row.room ? mapRoom(row.room) : undefined,
    }));
  }

  async checkInReservation(reservationId: string): Promise<void> {
    const db = getDb();
    const today = dateOnly(new Date());

    const reservation = await db.query.reservations.findFirst({
      where: and(
        eq(schema.reservations.id, reservationId),
        eq(schema.reservations.hotelId, this.hotelId),
        eq(schema.reservations.status, "confirmed"),
      ),
    });

    if (!reservation) return;
    if (reservation.checkInDate > today) {
      throw new Error("Cannot check in before arrival date.");
    }

    const availableRoom = await db.query.rooms.findFirst({
      where: and(
        eq(schema.rooms.hotelId, this.hotelId),
        eq(schema.rooms.status, "available"),
        eq(schema.rooms.isActive, true),
      ),
    });

    if (!availableRoom) throw new Error("No available room for check-in.");

    await db
      .update(schema.reservations)
      .set({
        status: "checked_in",
        roomId: availableRoom.id,
        updatedBy: "Front Desk",
        updatedAt: new Date(),
      })
      .where(eq(schema.reservations.id, reservationId));

    await db
      .update(schema.rooms)
      .set({ status: "occupied", updatedAt: new Date() })
      .where(eq(schema.rooms.id, availableRoom.id));

    // Create folio if not exists
    const existing = await db.query.folios.findFirst({
      where: and(
        eq(schema.folios.reservationId, reservationId),
        eq(schema.folios.hotelId, this.hotelId),
      ),
    });

    if (!existing) {
      const roomWithType = await db.query.rooms.findFirst({
        where: eq(schema.rooms.id, availableRoom.id),
        with: { roomType: true },
      });

      const rate = roomWithType ? Number(roomWithType.roomType.baseRate) : 1800;
      const nights = nightsBetween(reservation.checkInDate, reservation.checkOutDate);
      const subtotal = nights * rate;
      const taxTotal = Math.round(subtotal * TAX_RATE);
      const total = subtotal + taxTotal;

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

    await db.insert(schema.reservationAuditEvents).values({
      hotelId: this.hotelId,
      reservationId,
      actor: "Front Desk",
      action: "checked_in",
      summary: `Guest checked in. Room ${availableRoom.roomNumber} assigned.`,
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
        payments: true,
      },
    });

    return rows.map((row) => ({
      folio: mapFolio(row),
      reservation: mapReservation(row.reservation),
      guest: mapGuest(row.reservation.guest),
      payments: row.payments.map(mapPayment),
    }));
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

  async collectPayment(folioId: string, amount: number, method: PaymentMethod): Promise<void> {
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
}
