"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getPmsRepository, type CheckInInput, type GuestFlag, type PaymentMethod } from "@/lib/pms";

const reservationPayloadSchema = z
  .object({
    guestName: z.string().trim().min(2),
    phone: z.string().trim().optional(),
    depositStatus: z.enum(["pending", "paid"]),
    source: z.string().trim().min(2),
    actor: z.string().trim().min(2).optional(),
    checkInDate: z.string().min(10),
    checkOutDate: z.string().min(10),
    adults: z.coerce.number().int().min(1).max(8),
    children: z.coerce.number().int().min(0).max(6),
    notes: z.string().trim().optional(),
  })
  .refine((value) => value.checkOutDate > value.checkInDate, {
    path: ["checkOutDate"],
    message: "Check-out date must be after check-in date.",
  });

const createReservationSchema = reservationPayloadSchema;

const updateReservationSchema = reservationPayloadSchema.extend({
  reservationId: z.string().trim().min(2),
});

const paymentSchema = z.object({
  folioId: z.string().min(2),
  amount: z.coerce.number().positive(),
  method: z.enum(["cash", "card", "upi", "bank_transfer"]),
});

function refreshCoreViews() {
  revalidatePath("/");
  revalidatePath("/reservations");
  revalidatePath("/front-desk");
  revalidatePath("/rooms");
  revalidatePath("/housekeeping");
  revalidatePath("/billing");
}

export async function createReservationAction(formData: FormData) {
  const parsed = createReservationSchema.safeParse({
    guestName: formData.get("guestName"),
    phone: formData.get("phone") || undefined,
    status: formData.get("status"),
    depositStatus: formData.get("depositStatus"),
    source: formData.get("source"),
    commissionPercent: formData.get("commissionPercent"),
    holdExpiresAt: formData.get("holdExpiresAt") || undefined,
    actor: formData.get("actor") || undefined,
    checkInDate: formData.get("checkInDate"),
    checkOutDate: formData.get("checkOutDate"),
    adults: formData.get("adults"),
    children: formData.get("children"),
    notes: formData.get("notes") || undefined,
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid reservation details.");
  }

  const roomTypeId = String(formData.get("roomTypeId") ?? "").trim() || undefined;
  const rateOverrideRaw = Number(formData.get("rateOverride") ?? 0);
  const rateOverride = rateOverrideRaw > 0 ? rateOverrideRaw : undefined;
  const repo = getPmsRepository();
  const { actor, ...payload } = parsed.data;
  await repo.createReservation({
    ...payload,
    status: "confirmed",
    createdBy: actor,
    roomTypeId,
    rateOverride,
  });
  refreshCoreViews();
}

export async function updateReservationAction(formData: FormData) {
  const parsed = updateReservationSchema.safeParse({
    reservationId: formData.get("reservationId"),
    guestName: formData.get("guestName"),
    phone: formData.get("phone") || undefined,
    status: formData.get("status"),
    depositStatus: formData.get("depositStatus"),
    source: formData.get("source"),
    commissionPercent: formData.get("commissionPercent"),
    holdExpiresAt: formData.get("holdExpiresAt") || undefined,
    actor: formData.get("actor") || undefined,
    checkInDate: formData.get("checkInDate"),
    checkOutDate: formData.get("checkOutDate"),
    adults: formData.get("adults"),
    children: formData.get("children"),
    notes: formData.get("notes") || undefined,
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid reservation details.");
  }

  const rateOverrideRaw = Number(formData.get("rateOverride") ?? 0);
  const rateOverride = rateOverrideRaw > 0 ? rateOverrideRaw : undefined;
  const repo = getPmsRepository();
  const { actor, ...payload } = parsed.data;
  await repo.updateReservation({
    ...payload,
    createdBy: actor,
    rateOverride,
  });
  refreshCoreViews();
}

export async function cancelReservationAction(formData: FormData) {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  if (!reservationId) return;

  const repo = getPmsRepository();
  await repo.cancelReservation(reservationId);
  refreshCoreViews();
}

export async function reinstateReservationAction(formData: FormData) {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  if (!reservationId) return;

  const repo = getPmsRepository();
  await repo.reinstateReservation(reservationId);
  refreshCoreViews();
}

export async function markDepositPaidAction(formData: FormData) {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  if (!reservationId) return;

  const repo = getPmsRepository();
  await repo.markDepositPaid(reservationId);
  refreshCoreViews();
}

export async function markReservationNoShowAction(formData: FormData) {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  if (!reservationId) return;

  const repo = getPmsRepository();
  await repo.markReservationNoShow(reservationId);
  refreshCoreViews();
}

export async function bulkMarkNoShowAction(formData: FormData) {
  const reservationIds = String(formData.get("reservationIds") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (reservationIds.length === 0) return { updated: 0 };

  const repo = getPmsRepository();
  const updated = await repo.bulkMarkNoShow(reservationIds, "Reservations Desk");
  refreshCoreViews();
  return { updated };
}

export async function sendReservationConfirmationsAction(formData: FormData) {
  const reservationIds = String(formData.get("reservationIds") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (reservationIds.length === 0) return { sent: 0 };

  const repo = getPmsRepository();
  const sent = await repo.sendReservationConfirmations(reservationIds, "Reservations Desk");
  refreshCoreViews();
  return { sent };
}

const checkInSchema = z.object({
  reservationId: z.string().min(1),
  roomId: z.string().min(1),
  keyCardsIssued: z.coerce.number().int().min(1).max(10),
  primaryIdType: z.string().trim().optional(),
  primaryIdNumber: z.string().trim().optional(),
  accompanyingGuests: z.string().optional(), // JSON array
});

export async function checkInReservationAction(
  _prevState: { error?: string } | null,
  formData: FormData,
): Promise<{ error?: string } | null> {
  const parsed = checkInSchema.safeParse({
    reservationId: formData.get("reservationId"),
    roomId: formData.get("roomId"),
    keyCardsIssued: formData.get("keyCardsIssued"),
    primaryIdType: formData.get("primaryIdType") || undefined,
    primaryIdNumber: formData.get("primaryIdNumber") || undefined,
    accompanyingGuests: formData.get("accompanyingGuests") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid check-in data." };
  }

  let accompanyingGuests: CheckInInput["accompanyingGuests"] = [];
  if (parsed.data.accompanyingGuests) {
    try {
      accompanyingGuests = JSON.parse(parsed.data.accompanyingGuests);
    } catch {
      return { error: "Invalid accompanying guests data." };
    }
  }

  const repo = getPmsRepository();
  try {
    await repo.checkInReservation({
      reservationId: parsed.data.reservationId,
      roomId: parsed.data.roomId,
      keyCardsIssued: parsed.data.keyCardsIssued,
      primaryIdType: parsed.data.primaryIdType,
      primaryIdNumber: parsed.data.primaryIdNumber,
      accompanyingGuests,
    });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Check-in failed." };
  }

  refreshCoreViews();
  return null;
}

export async function listAvailableRoomsAction(roomTypeId?: string) {
  const repo = getPmsRepository();
  return repo.listAvailableRooms(roomTypeId);
}

export async function checkOutReservationAction(formData: FormData) {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  if (!reservationId) return;

  const repo = getPmsRepository();
  await repo.checkOutReservation(reservationId);
  refreshCoreViews();
}

export async function checkOutWithSettlementAction(
  _prevState: { error?: string } | null,
  formData: FormData,
): Promise<{ error?: string } | null> {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  if (!reservationId) return { error: "Missing reservation ID." };

  const folioId = String(formData.get("folioId") ?? "").trim();
  const paymentAmount = Number(formData.get("paymentAmount") ?? 0);
  const paymentMethod = String(formData.get("paymentMethod") ?? "cash") as PaymentMethod;
  const paymentReference = String(formData.get("paymentReference") ?? "").trim() || undefined;

  const repo = getPmsRepository();
  try {
    if (folioId && paymentAmount > 0) {
      await repo.collectPayment(folioId, paymentAmount, paymentMethod, paymentReference);
    }
    await repo.checkOutReservation(reservationId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Checkout failed." };
  }

  refreshCoreViews();
  return null;
}

export async function checkOutOnCreditAction(
  _prevState: { error?: string } | null,
  formData: FormData,
): Promise<{ error?: string } | null> {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  const creditNote = String(formData.get("creditNote") ?? "").trim();
  if (!reservationId) return { error: "Missing reservation ID." };
  if (!creditNote) return { error: "A credit note is required to check out on credit." };

  const repo = getPmsRepository();
  try {
    await repo.checkOutOnCredit(reservationId, creditNote);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Credit checkout failed." };
  }
  refreshCoreViews();
  return null;
}

export async function addFolioChargeAction(formData: FormData) {
  const folioId = String(formData.get("folioId") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const amount = Number(formData.get("amount") ?? 0);
  if (!folioId || !description || amount <= 0) throw new Error("Invalid charge details.");

  const repo = getPmsRepository();
  await repo.addFolioCharge(folioId, description, amount);
  refreshCoreViews();
}

export async function markRoomCleanedAction(formData: FormData) {
  const roomId = String(formData.get("roomId") ?? "").trim();
  if (!roomId) return;

  const repo = getPmsRepository();
  await repo.markRoomAsCleaned(roomId);
  refreshCoreViews();
}

export async function collectPaymentAction(formData: FormData) {
  const parsed = paymentSchema.safeParse({
    folioId: formData.get("folioId"),
    amount: formData.get("amount"),
    method: formData.get("method"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid payment details.");
  }

  const reference = String(formData.get("reference") ?? "").trim() || undefined;
  const repo = getPmsRepository();
  await repo.collectPayment(parsed.data.folioId, parsed.data.amount, parsed.data.method as PaymentMethod, reference);
  refreshCoreViews();
}

export async function updateGuestAction(formData: FormData) {
  const guestId = String(formData.get("guestId") ?? "").trim();
  if (!guestId) return;

  const repo = getPmsRepository();
  await repo.updateGuest({
    guestId,
    fullName: String(formData.get("fullName") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim() || undefined,
    email: String(formData.get("email") ?? "").trim() || undefined,
    nationality: String(formData.get("nationality") ?? "").trim() || undefined,
    idType: String(formData.get("idType") ?? "").trim() || undefined,
    idNumber: String(formData.get("idNumber") ?? "").trim() || undefined,
    notes: String(formData.get("notes") ?? "").trim() || undefined,
  });
  revalidatePath("/guests");
}

export async function mergeGuestsAction(formData: FormData) {
  const targetGuestId = String(formData.get("targetGuestId") ?? "").trim();
  const sourceGuestId = String(formData.get("sourceGuestId") ?? "").trim();
  if (!targetGuestId || !sourceGuestId) throw new Error("Both guest IDs are required.");
  if (targetGuestId === sourceGuestId) throw new Error("Cannot merge a guest with themselves.");

  const repo = getPmsRepository();
  await repo.mergeGuests(targetGuestId, sourceGuestId);
  revalidatePath("/guests");
}

export async function flagGuestAction(formData: FormData) {
  const guestId = String(formData.get("guestId") ?? "").trim();
  const flag = String(formData.get("flag") ?? "").trim() as GuestFlag;
  const value = formData.get("value") === "true";
  if (!guestId || !flag) return;

  const repo = getPmsRepository();
  await repo.flagGuest(guestId, flag, value);
  revalidatePath("/guests");
}

// Room type management

export async function createRoomTypeAction(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const baseRate = Number(formData.get("baseRate"));
  const maxOccupancy = Number(formData.get("maxOccupancy"));
  if (!name || isNaN(baseRate) || isNaN(maxOccupancy)) throw new Error("Invalid room type details.");

  const repo = getPmsRepository();
  await repo.createRoomType({ name, baseRate, maxOccupancy });
  revalidatePath("/rooms");
  revalidatePath("/");
}

export async function updateRoomTypeAction(formData: FormData) {
  const roomTypeId = String(formData.get("roomTypeId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const baseRate = Number(formData.get("baseRate"));
  const maxOccupancy = Number(formData.get("maxOccupancy"));
  if (!roomTypeId || !name || isNaN(baseRate) || isNaN(maxOccupancy)) throw new Error("Invalid room type details.");

  const repo = getPmsRepository();
  await repo.updateRoomType({ roomTypeId, name, baseRate, maxOccupancy });
  revalidatePath("/rooms");
  revalidatePath("/");
}

export async function deleteRoomTypeAction(formData: FormData) {
  const roomTypeId = String(formData.get("roomTypeId") ?? "").trim();
  if (!roomTypeId) return;

  const repo = getPmsRepository();
  await repo.deleteRoomType(roomTypeId);
  revalidatePath("/rooms");
  revalidatePath("/");
}

// Room management

export async function createRoomAction(formData: FormData) {
  const roomNumber = String(formData.get("roomNumber") ?? "").trim();
  const roomTypeId = String(formData.get("roomTypeId") ?? "").trim();
  const floorLabel = String(formData.get("floorLabel") ?? "").trim() || undefined;
  const bedType = String(formData.get("bedType") ?? "").trim() || undefined;
  const isSmoking = formData.get("isSmoking") === "true";
  if (!roomNumber || !roomTypeId) throw new Error("Room number and type are required.");

  const repo = getPmsRepository();
  await repo.createRoom({ roomNumber, roomTypeId, floorLabel, bedType, isSmoking });
  revalidatePath("/rooms");
  revalidatePath("/");
}

export async function updateRoomAction(formData: FormData) {
  const roomId = String(formData.get("roomId") ?? "").trim();
  const roomNumber = String(formData.get("roomNumber") ?? "").trim();
  const roomTypeId = String(formData.get("roomTypeId") ?? "").trim();
  const floorLabel = String(formData.get("floorLabel") ?? "").trim() || undefined;
  const bedType = String(formData.get("bedType") ?? "").trim() || undefined;
  const isSmoking = formData.get("isSmoking") === "true";
  if (!roomId || !roomNumber || !roomTypeId) throw new Error("Invalid room details.");

  const repo = getPmsRepository();
  await repo.updateRoom({ roomId, roomNumber, roomTypeId, floorLabel, bedType, isSmoking });
  revalidatePath("/rooms");
  revalidatePath("/");
}

export async function setRoomStatusAction(formData: FormData) {
  const roomId = String(formData.get("roomId") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  if (!roomId || !status) return;

  const repo = getPmsRepository();
  await repo.setRoomStatus(roomId, status as import("@/lib/pms").RoomStatus);
  revalidatePath("/rooms");
  revalidatePath("/");
}

export async function toggleRoomActiveAction(formData: FormData) {
  const roomId = String(formData.get("roomId") ?? "").trim();
  const isActive = formData.get("isActive") === "true";
  const reason = String(formData.get("reason") ?? "").trim() || undefined;
  if (!roomId) return;

  const repo = getPmsRepository();
  await repo.toggleRoomActive(roomId, isActive, reason);
  revalidatePath("/rooms");
  revalidatePath("/");
}
