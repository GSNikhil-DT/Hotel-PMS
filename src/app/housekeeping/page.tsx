import { markRoomCleanedAction } from "@/app/actions/pms-actions";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getPmsRepository } from "@/lib/pms";

export const dynamic = "force-dynamic";

export default async function HousekeepingPage() {
  const repo = getPmsRepository();
  const allRooms = await repo.listRooms();

  const dirtyRooms = allRooms.filter((room) => room.status === "dirty");
  const outOfServiceRooms = allRooms.filter(
    (room) => room.status === "out_of_service" || room.status === "out_of_order",
  );

  return (
    <AppShell
      title="Housekeeping"
      description="Cleaning queue and out-of-service rooms."
    >
      <div className="space-y-4">
        {/* Cleaning queue */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>Cleaning Queue</CardTitle>
                <CardDescription>Rooms that need cleaning after checkout.</CardDescription>
              </div>
              {dirtyRooms.length > 0 && (
                <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700">
                  {dirtyRooms.length} pending
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Room</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Floor</TableHead>
                  <TableHead className="w-40">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dirtyRooms.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-sm text-muted-foreground py-8">
                      All rooms are clean.
                    </TableCell>
                  </TableRow>
                ) : (
                  dirtyRooms.map((room) => (
                    <TableRow key={room.id}>
                      <TableCell className="font-medium">{room.roomNumber}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{room.roomType.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{room.floorLabel ?? "—"}</TableCell>
                      <TableCell>
                        <form action={markRoomCleanedAction}>
                          <input type="hidden" name="roomId" value={room.id} />
                          <Button type="submit" size="sm">Mark Cleaned</Button>
                        </form>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Out-of-service rooms */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>Out of Service</CardTitle>
                <CardDescription>
                  Rooms removed from inventory. Restore them in Room Management when ready.
                </CardDescription>
              </div>
              {outOfServiceRooms.length > 0 && (
                <Badge variant="outline" className="border-red-300 bg-red-50 text-red-700">
                  {outOfServiceRooms.length} room{outOfServiceRooms.length !== 1 ? "s" : ""}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Room</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Floor</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {outOfServiceRooms.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-sm text-muted-foreground py-8">
                      No rooms are out of service.
                    </TableCell>
                  </TableRow>
                ) : (
                  outOfServiceRooms.map((room) => (
                    <TableRow key={room.id}>
                      <TableCell className="font-medium">{room.roomNumber}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{room.roomType.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{room.floorLabel ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="border-red-300 bg-red-50 text-red-700 text-xs">
                          {room.status === "out_of_order" ? "Out of Order" : "Out of Service"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
