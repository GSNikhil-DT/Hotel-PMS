import { RoomsBoard } from "@/components/rooms/rooms-board";
import { AppShell } from "@/components/layout/app-shell";
import { getPmsRepository } from "@/lib/pms";
import {
  createRoomTypeAction,
  updateRoomTypeAction,
  deleteRoomTypeAction,
  createRoomAction,
  updateRoomAction,
  toggleRoomActiveAction,
} from "@/app/actions/pms-actions";

export const dynamic = "force-dynamic";

export default async function RoomsPage() {
  const repo = getPmsRepository();
  const [roomTypes, rooms] = await Promise.all([repo.listRoomTypes(), repo.listRooms()]);

  return (
    <AppShell title="Room Management" description="Manage room types, rates, and individual rooms.">
      <RoomsBoard
        roomTypes={roomTypes}
        rooms={rooms}
        createRoomTypeAction={createRoomTypeAction}
        updateRoomTypeAction={updateRoomTypeAction}
        deleteRoomTypeAction={deleteRoomTypeAction}
        createRoomAction={createRoomAction}
        updateRoomAction={updateRoomAction}
        toggleRoomActiveAction={toggleRoomActiveAction}
      />
    </AppShell>
  );
}
