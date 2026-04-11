import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const roomStatusEnum = pgEnum("room_status", [
  "available",
  "occupied",
  "dirty",
  "out_of_service",
  "out_of_order",
]);

export const reservationStatusEnum = pgEnum("reservation_status", [
  "confirmed",
  "checked_in",
  "checked_out",
  "cancelled",
  "no_show",
]);

export const depositStatusEnum = pgEnum("deposit_status", ["pending", "paid"]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "cash",
  "card",
  "upi",
  "bank_transfer",
]);

// ---------------------------------------------------------------------------
// Hotels
// ---------------------------------------------------------------------------

export const hotels = pgTable("hotels", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 150 }).notNull(),
  timezone: varchar("timezone", { length: 64 }).notNull().default("Asia/Kolkata"),
  currencyCode: varchar("currency_code", { length: 8 }).notNull().default("INR"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Room types
// ---------------------------------------------------------------------------

export const roomTypes = pgTable(
  "room_types",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    hotelId: uuid("hotel_id")
      .notNull()
      .references(() => hotels.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 80 }).notNull(),
    baseRate: numeric("base_rate", { precision: 10, scale: 2 }).notNull(),
    maxOccupancy: integer("max_occupancy").notNull().default(2),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("room_types_hotel_name_uniq").on(table.hotelId, table.name)],
);

// ---------------------------------------------------------------------------
// Rooms
// ---------------------------------------------------------------------------

export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    hotelId: uuid("hotel_id")
      .notNull()
      .references(() => hotels.id, { onDelete: "cascade" }),
    roomTypeId: uuid("room_type_id")
      .notNull()
      .references(() => roomTypes.id, { onDelete: "restrict" }),
    roomNumber: varchar("room_number", { length: 20 }).notNull(),
    floorLabel: varchar("floor_label", { length: 20 }),
    status: roomStatusEnum("status").notNull().default("available"),
    isActive: boolean("is_active").notNull().default(true),
    outOfServiceReason: varchar("out_of_service_reason", { length: 120 }),
    bedType: varchar("bed_type", { length: 40 }),
    isSmoking: boolean("is_smoking").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("rooms_hotel_number_uniq").on(table.hotelId, table.roomNumber)],
);

// ---------------------------------------------------------------------------
// Guests
// ---------------------------------------------------------------------------

export const guests = pgTable("guests", {
  id: uuid("id").defaultRandom().primaryKey(),
  hotelId: uuid("hotel_id")
    .notNull()
    .references(() => hotels.id, { onDelete: "cascade" }),
  fullName: varchar("full_name", { length: 140 }).notNull(),
  phone: varchar("phone", { length: 32 }),
  email: varchar("email", { length: 120 }),
  nationality: varchar("nationality", { length: 80 }),
  idType: varchar("id_type", { length: 40 }),
  idNumber: varchar("id_number", { length: 80 }),
  isVip: boolean("is_vip").notNull().default(false),
  isBlacklisted: boolean("is_blacklisted").notNull().default(false),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Reservations
// ---------------------------------------------------------------------------

export const reservations = pgTable("reservations", {
  id: uuid("id").defaultRandom().primaryKey(),
  hotelId: uuid("hotel_id")
    .notNull()
    .references(() => hotels.id, { onDelete: "cascade" }),
  guestId: uuid("guest_id")
    .notNull()
    .references(() => guests.id, { onDelete: "restrict" }),
  roomTypeId: uuid("room_type_id").references(() => roomTypes.id, { onDelete: "restrict" }),
  roomId: uuid("room_id").references(() => rooms.id, { onDelete: "set null" }),
  status: reservationStatusEnum("status").notNull().default("confirmed"),
  depositStatus: depositStatusEnum("deposit_status").notNull().default("pending"),
  source: varchar("source", { length: 40 }).notNull().default("walk_in"),
  commissionPercent: numeric("commission_percent", { precision: 5, scale: 2 })
    .notNull()
    .default("0"),
  rateOverride: numeric("rate_override", { precision: 12, scale: 2 }),
  checkInDate: date("check_in_date", { mode: "string" }).notNull(),
  checkOutDate: date("check_out_date", { mode: "string" }).notNull(),
  adults: integer("adults").notNull().default(1),
  children: integer("children").notNull().default(0),
  notes: text("notes"),
  lastConfirmationSentAt: timestamp("last_confirmation_sent_at", { withTimezone: true }),
  keyCardsIssued: integer("key_cards_issued").notNull().default(1),
  createdBy: varchar("created_by", { length: 120 }),
  updatedBy: varchar("updated_by", { length: 120 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Reservation audit events
// ---------------------------------------------------------------------------

export const reservationAuditEvents = pgTable("reservation_audit_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  hotelId: uuid("hotel_id")
    .notNull()
    .references(() => hotels.id, { onDelete: "cascade" }),
  reservationId: uuid("reservation_id")
    .notNull()
    .references(() => reservations.id, { onDelete: "cascade" }),
  actor: varchar("actor", { length: 120 }).notNull(),
  action: varchar("action", { length: 80 }).notNull(),
  summary: text("summary").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Folios
// ---------------------------------------------------------------------------

export const folios = pgTable("folios", {
  id: uuid("id").defaultRandom().primaryKey(),
  hotelId: uuid("hotel_id")
    .notNull()
    .references(() => hotels.id, { onDelete: "cascade" }),
  reservationId: uuid("reservation_id")
    .notNull()
    .unique()
    .references(() => reservations.id, { onDelete: "cascade" }),
  subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull().default("0"),
  taxTotal: numeric("tax_total", { precision: 12, scale: 2 }).notNull().default("0"),
  chargesTotal: numeric("charges_total", { precision: 12, scale: 2 }).notNull().default("0"),
  total: numeric("total", { precision: 12, scale: 2 }).notNull().default("0"),
  amountPaid: numeric("amount_paid", { precision: 12, scale: 2 }).notNull().default("0"),
  balanceDue: numeric("balance_due", { precision: 12, scale: 2 }).notNull().default("0"),
  creditNote: text("credit_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Folio charges (ad-hoc: damages, food, laundry, extras)
// ---------------------------------------------------------------------------

export const folioCharges = pgTable("folio_charges", {
  id: uuid("id").defaultRandom().primaryKey(),
  hotelId: uuid("hotel_id")
    .notNull()
    .references(() => hotels.id, { onDelete: "cascade" }),
  folioId: uuid("folio_id")
    .notNull()
    .references(() => folios.id, { onDelete: "cascade" }),
  description: varchar("description", { length: 200 }).notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

export const payments = pgTable("payments", {
  id: uuid("id").defaultRandom().primaryKey(),
  hotelId: uuid("hotel_id")
    .notNull()
    .references(() => hotels.id, { onDelete: "cascade" }),
  folioId: uuid("folio_id")
    .notNull()
    .references(() => folios.id, { onDelete: "cascade" }),
  method: paymentMethodEnum("method").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  reference: varchar("reference", { length: 120 }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Accompanying guests
// ---------------------------------------------------------------------------

export const accompanyingGuests = pgTable("accompanying_guests", {
  id: uuid("id").defaultRandom().primaryKey(),
  hotelId: uuid("hotel_id")
    .notNull()
    .references(() => hotels.id, { onDelete: "cascade" }),
  reservationId: uuid("reservation_id")
    .notNull()
    .references(() => reservations.id, { onDelete: "cascade" }),
  fullName: varchar("full_name", { length: 140 }).notNull(),
  idType: varchar("id_type", { length: 40 }),
  idNumber: varchar("id_number", { length: 80 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Relations
// ---------------------------------------------------------------------------

export const hotelsRelations = relations(hotels, ({ many }) => ({
  rooms: many(rooms),
  roomTypes: many(roomTypes),
  guests: many(guests),
  reservations: many(reservations),
}));

export const roomTypesRelations = relations(roomTypes, ({ one, many }) => ({
  hotel: one(hotels, { fields: [roomTypes.hotelId], references: [hotels.id] }),
  rooms: many(rooms),
}));

export const roomsRelations = relations(rooms, ({ one }) => ({
  hotel: one(hotels, { fields: [rooms.hotelId], references: [hotels.id] }),
  roomType: one(roomTypes, { fields: [rooms.roomTypeId], references: [roomTypes.id] }),
}));

export const guestsRelations = relations(guests, ({ one, many }) => ({
  hotel: one(hotels, { fields: [guests.hotelId], references: [hotels.id] }),
  reservations: many(reservations),
}));

export const reservationsRelations = relations(reservations, ({ one, many }) => ({
  hotel: one(hotels, { fields: [reservations.hotelId], references: [hotels.id] }),
  guest: one(guests, { fields: [reservations.guestId], references: [guests.id] }),
  room: one(rooms, { fields: [reservations.roomId], references: [rooms.id] }),
  auditEvents: many(reservationAuditEvents),
  folios: many(folios),
  accompanyingGuests: many(accompanyingGuests),
}));

export const reservationAuditEventsRelations = relations(reservationAuditEvents, ({ one }) => ({
  hotel: one(hotels, {
    fields: [reservationAuditEvents.hotelId],
    references: [hotels.id],
  }),
  reservation: one(reservations, {
    fields: [reservationAuditEvents.reservationId],
    references: [reservations.id],
  }),
}));

export const foliosRelations = relations(folios, ({ one, many }) => ({
  hotel: one(hotels, { fields: [folios.hotelId], references: [hotels.id] }),
  reservation: one(reservations, {
    fields: [folios.reservationId],
    references: [reservations.id],
  }),
  payments: many(payments),
  charges: many(folioCharges),
}));

export const folioChargesRelations = relations(folioCharges, ({ one }) => ({
  hotel: one(hotels, { fields: [folioCharges.hotelId], references: [hotels.id] }),
  folio: one(folios, { fields: [folioCharges.folioId], references: [folios.id] }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  hotel: one(hotels, { fields: [payments.hotelId], references: [hotels.id] }),
  folio: one(folios, { fields: [payments.folioId], references: [folios.id] }),
}));

export const accompanyingGuestsRelations = relations(accompanyingGuests, ({ one }) => ({
  hotel: one(hotels, { fields: [accompanyingGuests.hotelId], references: [hotels.id] }),
  reservation: one(reservations, {
    fields: [accompanyingGuests.reservationId],
    references: [reservations.id],
  }),
}));
