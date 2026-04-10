import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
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
import { titleFromStatus } from "@/lib/pms/format";

export const dynamic = "force-dynamic";

export default async function RoomsPage() {
  const repo = getPmsRepository();
  const rooms = await repo.listRooms();

  return (
    <AppShell title="Room Management" description="Live room board with occupancy and readiness states.">
      <Card>
        <CardHeader>
          <CardTitle>Room Board</CardTitle>
          <CardDescription>Single source of truth for assignable inventory.</CardDescription>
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
              {rooms.map((room) => (
                <TableRow key={room.id}>
                  <TableCell className="font-medium">{room.roomNumber}</TableCell>
                  <TableCell>{room.roomType.name}</TableCell>
                  <TableCell>{room.floorLabel ?? "-"}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{titleFromStatus(room.status)}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </AppShell>
  );
}
