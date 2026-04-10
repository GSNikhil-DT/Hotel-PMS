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
  const [reservations, rooms, snapshot] = await Promise.all([
    repo.listReservations(),
    repo.listRooms(),
    repo.getDashboardSnapshot(),
  ]);
  const { checkOutsToday } = snapshot;
  const reservationAudits = await Promise.all(
    reservations.map(async (row) => ({
      reservationId: row.reservation.id,
      events: await repo.listReservationAuditEvents(row.reservation.id),
    })),
  );

  return (
    <AppShell title="Reservations">
      <ReservationsBoard
        rows={reservations}
        rooms={rooms}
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
