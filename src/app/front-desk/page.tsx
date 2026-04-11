import { checkOutOnCreditAction, checkOutWithSettlementAction } from "@/app/actions/pms-actions";
import { CheckInSheet } from "@/components/front-desk/check-in-sheet";
import { CheckOutSheet } from "@/components/front-desk/check-out-sheet";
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
import { Crown, ShieldAlert } from "lucide-react";
import { getPmsRepository } from "@/lib/pms";
import { formatInr } from "@/lib/pms/format";

export const dynamic = "force-dynamic";

export default async function FrontDeskPage() {
  const repo = getPmsRepository();
  const [arrivals, inHouse] = await Promise.all([
    repo.listArrivals(),
    repo.listInHouse(),
  ]);

  // Pre-fetch available rooms per reservation's room type so the sheet has them instantly
  const roomTypeIds = [...new Set(arrivals.map((a) => a.reservation.roomTypeId).filter(Boolean))] as string[];
  const availableRoomsByType = Object.fromEntries(
    await Promise.all(
      roomTypeIds.map(async (id) => [id, await repo.listAvailableRooms(id)] as const),
    ),
  );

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
                  <TableHead>Stay</TableHead>
                  <TableHead>Room Type</TableHead>
                  <TableHead>Deposit</TableHead>
                  <TableHead>Est. Total</TableHead>
                  <TableHead className="w-36">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {arrivals.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-sm text-muted-foreground">
                      No pending arrivals.
                    </TableCell>
                  </TableRow>
                ) : (
                  arrivals.map((row) => {
                    const availableRooms = row.reservation.roomTypeId
                      ? availableRoomsByType[row.reservation.roomTypeId] ?? []
                      : [];
                    return (
                      <TableRow key={row.reservation.id}>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <p className="font-medium">{row.guest.fullName}</p>
                            {row.guest.isVip && <Crown className="size-3.5 text-amber-500 shrink-0" />}
                            {row.guest.isBlacklisted && <ShieldAlert className="size-3.5 text-destructive shrink-0" />}
                          </div>
                          <p className="text-xs text-muted-foreground">{row.guest.phone ?? "No phone"}</p>
                        </TableCell>
                        <TableCell className="text-sm">
                          {row.reservation.checkInDate} → {row.reservation.checkOutDate}
                        </TableCell>
                        <TableCell className="text-sm">
                          {row.roomType?.name ?? "—"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              row.reservation.depositStatus === "paid"
                                ? "border-emerald-600 bg-emerald-600 text-white"
                                : "border-amber-500 bg-amber-500 text-white"
                            }
                          >
                            {row.reservation.depositStatus === "paid" ? "Paid" : "Pending"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm font-medium">
                          {row.folio ? formatInr(row.folio.total) : "—"}
                        </TableCell>
                        <TableCell>
                          <CheckInSheet
                            reservation={row.reservation}
                            guest={row.guest}
                            roomType={row.roomType}
                            folio={row.folio}
                            availableRooms={availableRooms}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })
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
                  <TableHead>Key Cards</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-36">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inHouse.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-sm text-muted-foreground">
                      No in-house guests.
                    </TableCell>
                  </TableRow>
                ) : (
                  inHouse.map((row) => (
                    <TableRow key={row.reservation.id}>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium">{row.guest.fullName}</span>
                          {row.guest.isVip && <Crown className="size-3.5 text-amber-500 shrink-0" />}
                          {row.guest.isBlacklisted && <ShieldAlert className="size-3.5 text-destructive shrink-0" />}
                        </div>
                      </TableCell>
                      <TableCell>
                        {row.room
                          ? <span>{row.room.roomNumber} <span className="text-xs text-muted-foreground">({(row.room as any).roomType?.name ?? ""})</span></span>
                          : "Unassigned"
                        }
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {row.reservation.keyCardsIssued}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="border-blue-600 bg-blue-600 text-white">
                          Checked In
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <CheckOutSheet
                          reservation={row.reservation}
                          guest={row.guest}
                          room={row.room as any}
                          folio={row.folio}
                          charges={row.charges}
                          settleAction={checkOutWithSettlementAction}
                          creditAction={checkOutOnCreditAction}
                        />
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
