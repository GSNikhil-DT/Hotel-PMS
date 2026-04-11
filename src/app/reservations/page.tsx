import {
  bulkMarkNoShowAction,
  cancelReservationAction,
  createReservationAction,
  markDepositPaidAction,
  markReservationNoShowAction,
  reinstateReservationAction,
  sendReservationConfirmationsAction,
  updateReservationAction,
} from "@/app/actions/pms-actions";
import { AppShell } from "@/components/layout/app-shell";
import { ReservationsBoard } from "@/components/reservations/reservations-board";
import { getPmsRepository } from "@/lib/pms";

export const dynamic = "force-dynamic";

export default async function ReservationsPage() {
  const repo = getPmsRepository();
  const [reservations, rooms, roomTypes, snapshot] = await Promise.all([
    repo.listReservations(),
    repo.listRooms(),
    repo.listRoomTypes(),
    repo.getDashboardSnapshot(),
  ]);
  const { checkOutsToday } = snapshot;
  const reservationIds = reservations.map((row) => row.reservation.id);
  const auditMap = await repo.batchListReservationAuditEvents(reservationIds);
  const reservationAudits = reservationIds.map((id) => ({
    reservationId: id,
    events: auditMap[id] ?? [],
  }));

  return (
    <AppShell title="Reservations">
      <ReservationsBoard
        rows={reservations}
        rooms={rooms}
        roomTypes={roomTypes}
        checkOutsToday={checkOutsToday}
        reservationAudits={reservationAudits}
        createReservationAction={createReservationAction}
        updateReservationAction={updateReservationAction}
        cancelReservationAction={cancelReservationAction}
        reinstateReservationAction={reinstateReservationAction}
        markDepositPaidAction={markDepositPaidAction}
        markReservationNoShowAction={markReservationNoShowAction}
        bulkMarkNoShowAction={bulkMarkNoShowAction}
        sendReservationConfirmationsAction={sendReservationConfirmationsAction}
      />
    </AppShell>
  );
}
