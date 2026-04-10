import { checkInReservationAction, checkOutReservationAction } from "@/app/actions/pms-actions";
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

export default async function FrontDeskPage() {
  const repo = getPmsRepository();
  const [arrivals, inHouse] = await Promise.all([repo.listArrivals(), repo.listInHouse()]);

  return (
    <AppShell
      title="Front Desk"
      description="Run the live guest journey from arrivals to in-house and checkout."
    >
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Arrivals Queue</CardTitle>
            <CardDescription>Confirm and check-in confirmed guests.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Guest</TableHead>
                  <TableHead>Stay Dates</TableHead>
                  <TableHead>Adults/Children</TableHead>
                  <TableHead className="w-40">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {arrivals.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                      No pending arrivals.
                    </TableCell>
                  </TableRow>
                ) : (
                  arrivals.map((row) => (
                    <TableRow key={row.reservation.id}>
                      <TableCell>
                        <p className="font-medium">{row.guest.fullName}</p>
                        <p className="text-xs text-muted-foreground">{row.guest.phone ?? "No phone"}</p>
                      </TableCell>
                      <TableCell>
                        {row.reservation.checkInDate} to {row.reservation.checkOutDate}
                      </TableCell>
                      <TableCell>
                        {row.reservation.adults}/{row.reservation.children}
                      </TableCell>
                      <TableCell>
                        <form action={checkInReservationAction}>
                          <input type="hidden" name="reservationId" value={row.reservation.id} />
                          <Button type="submit" size="sm">Check In</Button>
                        </form>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>In-house Guests</CardTitle>
            <CardDescription>Monitor active stays and complete checkout.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Guest</TableHead>
                  <TableHead>Room</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-40">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inHouse.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                      No in-house guests.
                    </TableCell>
                  </TableRow>
                ) : (
                  inHouse.map((row) => (
                    <TableRow key={row.reservation.id}>
                      <TableCell>{row.guest.fullName}</TableCell>
                      <TableCell>{row.room?.roomNumber ?? "Unassigned"}</TableCell>
                      <TableCell>
                        <Badge variant="outline">Checked In</Badge>
                      </TableCell>
                      <TableCell>
                        <form action={checkOutReservationAction}>
                          <input type="hidden" name="reservationId" value={row.reservation.id} />
                          <Button type="submit" size="sm" variant="outline">Check Out</Button>
                        </form>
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
