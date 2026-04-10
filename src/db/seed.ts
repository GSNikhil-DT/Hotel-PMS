/**
 * Seed script — run once to populate the Neon database with initial hotel data.
 * Usage: DATABASE_URL=... npx tsx src/db/seed.ts
 */
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("Missing DATABASE_URL");

const db = drizzle(neon(databaseUrl), { schema });

async function seed() {
  console.log("Seeding hotel-pms database...");

  // Hotel
  const [hotel] = await db
    .insert(schema.hotels)
    .values({
      name: "Hotel PMS Demo",
      timezone: "Asia/Kolkata",
      currencyCode: "INR",
    })
    .onConflictDoNothing()
    .returning();

  if (!hotel) {
    console.log("Hotel already exists — skipping seed.");
    process.exit(0);
  }

  console.log(`Hotel created: ${hotel.id}`);

  // Room types
  const [standard, deluxe] = await db
    .insert(schema.roomTypes)
    .values([
      { hotelId: hotel.id, name: "Standard", baseRate: "1800", maxOccupancy: 2 },
      { hotelId: hotel.id, name: "Deluxe", baseRate: "2600", maxOccupancy: 3 },
    ])
    .returning();

  console.log(`Room types created: Standard (${standard.id}), Deluxe (${deluxe.id})`);

  // Rooms
  await db.insert(schema.rooms).values([
    { hotelId: hotel.id, roomTypeId: standard.id, roomNumber: "101", floorLabel: "1", status: "available" },
    { hotelId: hotel.id, roomTypeId: standard.id, roomNumber: "102", floorLabel: "1", status: "available" },
    { hotelId: hotel.id, roomTypeId: standard.id, roomNumber: "103", floorLabel: "1", status: "dirty" },
    { hotelId: hotel.id, roomTypeId: deluxe.id,   roomNumber: "201", floorLabel: "2", status: "occupied" },
    { hotelId: hotel.id, roomTypeId: deluxe.id,   roomNumber: "202", floorLabel: "2", status: "available" },
    { hotelId: hotel.id, roomTypeId: deluxe.id,   roomNumber: "203", floorLabel: "2", status: "out_of_service" },
  ]);

  console.log("6 rooms created.");
  console.log(`\nDone. Hotel ID: ${hotel.id}`);
  console.log("Add this to your .env.local:\n  HOTEL_ID=" + hotel.id);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
