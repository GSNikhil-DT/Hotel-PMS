"use client";

import { startTransition, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type Room, type RoomStatus, type RoomType } from "@/lib/pms";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type RoomsBoardProps = {
  roomTypes: RoomType[];
  rooms: Array<Room & { roomType: RoomType }>;
  createRoomTypeAction: (fd: FormData) => Promise<void>;
  updateRoomTypeAction: (fd: FormData) => Promise<void>;
  deleteRoomTypeAction: (fd: FormData) => Promise<void>;
  createRoomAction: (fd: FormData) => Promise<void>;
  updateRoomAction: (fd: FormData) => Promise<void>;
  toggleRoomActiveAction: (fd: FormData) => Promise<void>;
};

// ---------------------------------------------------------------------------
// Status helpers
// ---------------------------------------------------------------------------

function statusBadgeClass(status: RoomStatus): string {
  switch (status) {
    case "available":
      return "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400";
    case "occupied":
      return "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400";
    case "dirty":
      return "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400";
    case "out_of_service":
    case "out_of_order":
      return "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400";
    default:
      return "";
  }
}

function statusLabel(status: RoomStatus): string {
  switch (status) {
    case "available": return "Available";
    case "occupied": return "Occupied";
    case "dirty": return "Dirty";
    case "out_of_service": return "Out of Service";
    case "out_of_order": return "Out of Order";
    default: return status;
  }
}

// ---------------------------------------------------------------------------
// Room Type Sheet (add/edit)
// ---------------------------------------------------------------------------

function RoomTypeSheet({
  open,
  onOpenChange,
  initial,
  action,
  submitLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: RoomType;
  action: (fd: FormData) => Promise<void>;
  submitLabel: string;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        await action(fd);
        toast.success(initial ? "Room type updated." : "Room type created.");
        onOpenChange(false);
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Something went wrong.");
      }
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>{initial ? "Edit Room Type" : "Add Room Type"}</SheetTitle>
        </SheetHeader>
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 px-4 pt-2 pb-4 flex-1 overflow-y-auto"
        >
          {initial && <input type="hidden" name="roomTypeId" value={initial.id} />}

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Name</label>
            <Input
              name="name"
              required
              defaultValue={initial?.name ?? ""}
              placeholder="e.g. Deluxe"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Base Rate (₹)</label>
            <Input
              name="baseRate"
              type="number"
              min={0}
              step={1}
              required
              defaultValue={initial?.baseRate ?? ""}
              placeholder="e.g. 2500"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Max Occupancy</label>
            <Input
              name="maxOccupancy"
              type="number"
              min={1}
              max={10}
              step={1}
              required
              defaultValue={initial?.maxOccupancy ?? ""}
              placeholder="e.g. 2"
            />
          </div>

          <SheetFooter className="px-0 mt-auto">
            <SheetClose render={<Button type="button" variant="outline">Cancel</Button>} />
            <Button type="submit">{submitLabel}</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Room Sheet (add/edit)
// ---------------------------------------------------------------------------

const BED_TYPES = ["Double Bed", "Twin Beds", "Single Bed", "King Bed", "Queen Bed"];

function RoomSheet({
  open,
  onOpenChange,
  initial,
  roomTypes,
  action,
  submitLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: Room & { roomType: RoomType };
  roomTypes: RoomType[];
  action: (fd: FormData) => Promise<void>;
  submitLabel: string;
}) {
  const router = useRouter();
  const [selectedTypeId, setSelectedTypeId] = useState<string>(
    initial?.roomTypeId ?? roomTypes[0]?.id ?? "",
  );
  const [bedType, setBedType] = useState<string>(initial?.bedType ?? BED_TYPES[0]);
  const [isSmoking, setIsSmoking] = useState<boolean>(initial?.isSmoking ?? false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("isSmoking", String(isSmoking));
    startTransition(async () => {
      try {
        await action(fd);
        toast.success(initial ? "Room updated." : "Room created.");
        onOpenChange(false);
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Something went wrong.");
      }
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>{initial ? "Edit Room" : "Add Room"}</SheetTitle>
        </SheetHeader>
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 px-4 pt-2 pb-4 flex-1 overflow-y-auto"
        >
          {initial && <input type="hidden" name="roomId" value={initial.id} />}
          <input type="hidden" name="roomTypeId" value={selectedTypeId} />
          <input type="hidden" name="bedType" value={bedType} />

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Room Number</label>
            <Input
              name="roomNumber"
              required
              defaultValue={initial?.roomNumber ?? ""}
              placeholder="e.g. 101"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Room Type</label>
            <Select value={selectedTypeId} onValueChange={(v) => v && setSelectedTypeId(v)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {roomTypes.map((rt) => (
                  <SelectItem key={rt.id} value={rt.id}>{rt.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Bed Type</label>
            <Select value={bedType} onValueChange={(v) => v && setBedType(v)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BED_TYPES.map((b) => (
                  <SelectItem key={b} value={b}>{b}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Floor</label>
            <Input
              name="floorLabel"
              defaultValue={initial?.floorLabel ?? ""}
              placeholder="e.g. 2"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
            <span className="text-sm font-medium">Smoking Room</span>
            <button
              type="button"
              onClick={() => setIsSmoking((v) => !v)}
              className={cn(
                "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors",
                isSmoking ? "bg-primary" : "bg-muted",
              )}
            >
              <span
                className={cn(
                  "pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition-transform",
                  isSmoking ? "translate-x-4" : "translate-x-0",
                )}
              />
            </button>
          </div>

          <SheetFooter className="px-0 mt-auto">
            <SheetClose render={<Button type="button" variant="outline">Cancel</Button>} />
            <Button type="submit">{submitLabel}</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Room Types Section
// ---------------------------------------------------------------------------

function RoomTypesSection({
  roomTypes,
  rooms,
  createRoomTypeAction,
  updateRoomTypeAction,
  deleteRoomTypeAction,
}: {
  roomTypes: RoomType[];
  rooms: Array<Room & { roomType: RoomType }>;
  createRoomTypeAction: (fd: FormData) => Promise<void>;
  updateRoomTypeAction: (fd: FormData) => Promise<void>;
  deleteRoomTypeAction: (fd: FormData) => Promise<void>;
}) {
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<RoomType | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoomType | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const roomCountByType = (typeId: string) =>
    rooms.filter((r) => r.roomTypeId === typeId).length;

  function handleDelete(rt: RoomType) {
    setDeleteTarget(rt);
    setDeleteConfirm(true);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const fd = new FormData();
    fd.set("roomTypeId", deleteTarget.id);
    startTransition(async () => {
      try {
        await deleteRoomTypeAction(fd);
        toast.success("Room type deleted.");
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not delete room type.");
      } finally {
        setDeleteConfirm(false);
        setDeleteTarget(null);
      }
    });
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle>Room Types</CardTitle>
          <Button size="sm" onClick={() => setAddOpen(true)}>+ Add Room Type</Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Base Rate (₹)</TableHead>
                <TableHead>Max Occupancy</TableHead>
                <TableHead>Rooms</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roomTypes.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    No room types defined yet.
                  </TableCell>
                </TableRow>
              )}
              {roomTypes.map((rt) => {
                const count = roomCountByType(rt.id);
                const canDelete = count === 0;
                return (
                  <TableRow key={rt.id}>
                    <TableCell className="font-medium">{rt.name}</TableCell>
                    <TableCell>₹{rt.baseRate.toLocaleString("en-IN")}</TableCell>
                    <TableCell>{rt.maxOccupancy}</TableCell>
                    <TableCell>{count}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setEditTarget(rt)}
                          aria-label={`Edit ${rt.name}`}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          disabled={!canDelete}
                          title={canDelete ? "Delete" : "Remove all rooms first"}
                          onClick={() => handleDelete(rt)}
                          aria-label={`Delete ${rt.name}`}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Delete confirmation inline */}
      {deleteConfirm && deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-popover rounded-xl border border-border shadow-xl p-6 max-w-sm w-full mx-4 flex flex-col gap-4">
            <p className="font-medium text-sm">Delete &ldquo;{deleteTarget.name}&rdquo;?</p>
            <p className="text-sm text-muted-foreground">This action cannot be undone.</p>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => { setDeleteConfirm(false); setDeleteTarget(null); }}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={confirmDelete}>Delete</Button>
            </div>
          </div>
        </div>
      )}

      {/* Add Sheet */}
      <RoomTypeSheet
        open={addOpen}
        onOpenChange={setAddOpen}
        action={createRoomTypeAction}
        submitLabel="Create"
      />

      {/* Edit Sheet */}
      {editTarget && (
        <RoomTypeSheet
          open={!!editTarget}
          onOpenChange={(open) => { if (!open) setEditTarget(null); }}
          initial={editTarget}
          action={updateRoomTypeAction}
          submitLabel="Save Changes"
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Rooms Section
// ---------------------------------------------------------------------------

const OOS_REASONS = [
  "AC Not Working",
  "Geyser / Water Heater Issue",
  "Plumbing Issue",
  "Electrical Fault",
  "TV / Remote Not Working",
  "Pest Control",
  "Renovation / Painting",
  "Deep Cleaning",
  "Other",
];

function ServiceCell({
  room,
  toggleRoomActiveAction,
}: {
  room: Room & { roomType: RoomType };
  toggleRoomActiveAction: (fd: FormData) => Promise<void>;
}) {
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const [reason, setReason] = useState(OOS_REASONS[0]);
  const isOccupied = room.status === "occupied";

  function handleRestoreToService() {
    const fd = new FormData();
    fd.set("roomId", room.id);
    fd.set("isActive", "true");
    startTransition(async () => {
      try {
        await toggleRoomActiveAction(fd);
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not restore room.");
      }
    });
  }

  function handleConfirmOos() {
    const fd = new FormData();
    fd.set("roomId", room.id);
    fd.set("isActive", "false");
    fd.set("reason", reason);
    startTransition(async () => {
      try {
        await toggleRoomActiveAction(fd);
        setPicking(false);
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not update room.");
      }
    });
  }

  if (!room.isActive) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-1">
            Out of Service
          </span>
          <button
            type="button"
            onClick={handleRestoreToService}
            className="text-xs font-medium px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
          >
            Restore
          </button>
        </div>
        {room.outOfServiceReason && (
          <p className="text-[11px] text-muted-foreground pl-0.5">{room.outOfServiceReason}</p>
        )}
      </div>
    );
  }

  if (picking) {
    return (
      <div className="flex items-center gap-2 flex-wrap">
        <Select value={reason} onValueChange={(v) => v && setReason(v)}>
          <SelectTrigger className="h-7 text-xs w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {OOS_REASONS.map((r) => (
              <SelectItem key={r} value={r} className="text-xs">{r}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button
          type="button"
          onClick={handleConfirmOos}
          className="text-xs font-medium px-2.5 py-1 rounded-md border border-red-300 bg-red-50 text-red-700 hover:bg-red-100 transition-colors"
        >
          Confirm
        </button>
        <button
          type="button"
          onClick={() => setPicking(false)}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={isOccupied}
      onClick={() => !isOccupied && setPicking(true)}
      title={isOccupied ? "Cannot change service status while occupied" : "Put out of service"}
      className={cn(
        "text-xs font-medium px-2.5 py-1 rounded-md border transition-colors",
        isOccupied
          ? "opacity-40 cursor-not-allowed bg-muted text-muted-foreground border-border"
          : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200",
      )}
    >
      In Service
    </button>
  );
}

function RoomsSection({
  rooms,
  roomTypes,
  createRoomAction,
  updateRoomAction,
  toggleRoomActiveAction,
}: {
  rooms: Array<Room & { roomType: RoomType }>;
  roomTypes: RoomType[];
  createRoomAction: (fd: FormData) => Promise<void>;
  updateRoomAction: (fd: FormData) => Promise<void>;
  toggleRoomActiveAction: (fd: FormData) => Promise<void>;
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<(Room & { roomType: RoomType }) | null>(null);

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle>Rooms</CardTitle>
          <Button size="sm" onClick={() => setAddOpen(true)} disabled={roomTypes.length === 0}>
            + Add Room
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Room No.</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Floor</TableHead>
                <TableHead>Bed</TableHead>
                <TableHead>Smoking</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Service</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rooms.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                    No rooms defined yet.
                  </TableCell>
                </TableRow>
              )}
              {rooms.map((room) => (
                <TableRow key={room.id}>
                  <TableCell className="font-medium">{room.roomNumber}</TableCell>
                  <TableCell>{room.roomType.name}</TableCell>
                  <TableCell>{room.floorLabel ?? "-"}</TableCell>
                  <TableCell className="text-sm">{room.bedType ?? "-"}</TableCell>
                  <TableCell>
                    {room.isSmoking ? (
                      <span className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">Yes</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">No</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge className={cn("border text-xs font-medium", statusBadgeClass(room.status))}>
                      {statusLabel(room.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <ServiceCell room={room} toggleRoomActiveAction={toggleRoomActiveAction} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => setEditTarget(room)}
                      aria-label={`Edit room ${room.roomNumber}`}
                    >
                      <Pencil className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add Sheet */}
      <RoomSheet
        open={addOpen}
        onOpenChange={setAddOpen}
        roomTypes={roomTypes}
        action={createRoomAction}
        submitLabel="Create Room"
      />

      {/* Edit Sheet */}
      {editTarget && (
        <RoomSheet
          open={!!editTarget}
          onOpenChange={(open) => { if (!open) setEditTarget(null); }}
          initial={editTarget}
          roomTypes={roomTypes}
          action={updateRoomAction}
          submitLabel="Save Changes"
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// RoomsBoard (root export)
// ---------------------------------------------------------------------------

export function RoomsBoard({
  roomTypes,
  rooms,
  createRoomTypeAction,
  updateRoomTypeAction,
  deleteRoomTypeAction,
  createRoomAction,
  updateRoomAction,
  toggleRoomActiveAction,
}: RoomsBoardProps) {
  return (
    <div className="flex flex-col gap-8">
      <RoomTypesSection
        roomTypes={roomTypes}
        rooms={rooms}
        createRoomTypeAction={createRoomTypeAction}
        updateRoomTypeAction={updateRoomTypeAction}
        deleteRoomTypeAction={deleteRoomTypeAction}
      />
      <RoomsSection
        rooms={rooms}
        roomTypes={roomTypes}
        createRoomAction={createRoomAction}
        updateRoomAction={updateRoomAction}
        toggleRoomActiveAction={toggleRoomActiveAction}
      />
    </div>
  );
}
