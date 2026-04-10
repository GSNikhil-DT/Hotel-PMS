import { markRoomCleanedAction } from "@/app/actions/pms-actions";
import { AppShell } from "@/components/layout/app-shell";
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

  return (
    <AppShell
      title="Housekeeping"
      description="Track cleaning tasks and release rooms back to front desk inventory."
    >
      <Card>
        <CardHeader>
          <CardTitle>Cleaning Queue</CardTitle>
          <CardDescription>Mark rooms as cleaned after inspection.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Room</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dirtyRooms.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-sm text-muted-foreground">
                    No dirty rooms right now.
                  </TableCell>
                </TableRow>
              ) : (
                dirtyRooms.map((room) => (
                  <TableRow key={room.id}>
                    <TableCell>{room.roomNumber}</TableCell>
                    <TableCell>{room.roomType.name}</TableCell>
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
    </AppShell>
  );
}
