"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getPmsRepository, type GuestFlag, type PaymentMethod } from "@/lib/pms";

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

  const repo = getPmsRepository();
  const { actor, ...payload } = parsed.data;
  repo.createReservation({
    ...payload,
    status: "confirmed",
    createdBy: actor,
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

  const repo = getPmsRepository();
  const { actor, ...payload } = parsed.data;
  repo.updateReservation({
    ...payload,
    status: "confirmed",
    createdBy: actor,
  });
  refreshCoreViews();
}

export async function cancelReservationAction(formData: FormData) {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  if (!reservationId) return;

  const repo = getPmsRepository();
  repo.cancelReservation(reservationId);
  refreshCoreViews();
}

export async function reinstateReservationAction(formData: FormData) {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  if (!reservationId) return;

  const repo = getPmsRepository();
  repo.reinstateReservation(reservationId);
  refreshCoreViews();
}

export async function markDepositPaidAction(formData: FormData) {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  if (!reservationId) return;

  const repo = getPmsRepository();
  repo.markDepositPaid(reservationId);
  refreshCoreViews();
}

export async function markReservationNoShowAction(formData: FormData) {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  if (!reservationId) return;

  const repo = getPmsRepository();
  repo.markReservationNoShow(reservationId);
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

export async function checkInReservationAction(formData: FormData) {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  if (!reservationId) return;

  const repo = getPmsRepository();
  repo.checkInReservation(reservationId);
  refreshCoreViews();
}

export async function checkOutReservationAction(formData: FormData) {
  const reservationId = String(formData.get("reservationId") ?? "").trim();
  if (!reservationId) return;

  const repo = getPmsRepository();
  repo.checkOutReservation(reservationId);
  refreshCoreViews();
}

export async function markRoomCleanedAction(formData: FormData) {
  const roomId = String(formData.get("roomId") ?? "").trim();
  if (!roomId) return;

  const repo = getPmsRepository();
  repo.markRoomAsCleaned(roomId);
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

  const repo = getPmsRepository();
  repo.collectPayment(parsed.data.folioId, parsed.data.amount, parsed.data.method as PaymentMethod);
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
    idType: String(formData.get("idType") ?? "").trim() || undefined,
    idNumber: String(formData.get("idNumber") ?? "").trim() || undefined,
    notes: String(formData.get("notes") ?? "").trim() || undefined,
  });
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
