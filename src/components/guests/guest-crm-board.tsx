"use client";

import { type ComponentType, startTransition, useEffect, useMemo, useOptimistic, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  Crown,
  GitMergeIcon,
  Pencil,
  Search,
  ShieldAlert,
  Star,
  UserCheck,
  Users,
  Repeat2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { type Guest, type GuestProfile, type ReservationStatus } from "@/lib/pms";
import { formatInr, titleFromStatus } from "@/lib/pms/format";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Optimistic update types & reducer
// ---------------------------------------------------------------------------

type GuestOptimisticUpdate =
  | { type: "flag_vip"; guestId: string; value: boolean }
  | { type: "flag_blacklist"; guestId: string; value: boolean }
  | { type: "update_guest"; guestId: string; updates: Partial<Guest> }
  | { type: "merge"; sourceGuestId: string };

function profileReducer(profiles: GuestProfile[], update: GuestOptimisticUpdate): GuestProfile[] {
  if (update.type === "merge") {
    return profiles.filter((p) => p.guest.id !== update.sourceGuestId);
  }
  return profiles.map((p) => {
    if (p.guest.id !== update.guestId) return p;
    switch (update.type) {
      case "flag_vip":
        return { ...p, guest: { ...p.guest, isVip: update.value } };
      case "flag_blacklist":
        return { ...p, guest: { ...p.guest, isBlacklisted: update.value } };
      case "update_guest":
        return { ...p, guest: { ...p.guest, ...update.updates } };
    }
  });
}

// ---------------------------------------------------------------------------
// Props & filter type
// ---------------------------------------------------------------------------

type Filter = "all" | "in_house" | "upcoming" | "returning" | "vip" | "blacklisted";

type GuestCrmBoardProps = {
  profiles: GuestProfile[];
  updateGuestAction: (formData: FormData) => void | Promise<void>;
  flagGuestAction: (formData: FormData) => void | Promise<void>;
  mergeGuestsAction: (formData: FormData) => void | Promise<void>;
};

const PAGE_SIZE = 15;

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function GuestCrmBoard({ profiles, updateGuestAction, flagGuestAction, mergeGuestsAction }: GuestCrmBoardProps) {
  const router = useRouter();
  const [optimisticProfiles, updateOptimistic] = useOptimistic(profiles, profileReducer);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const [selectedGuestId, setSelectedGuestId] = useState<string | null>(null);
  const [blacklistTarget, setBlacklistTarget] = useState<{ guestId: string; name: string; value: boolean } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // Merge: first click = select target, second = confirm source to merge into target
  const [mergeTarget, setMergeTarget] = useState<{ guestId: string; name: string } | null>(null);
  const [mergeSource, setMergeSource] = useState<{ guestId: string; name: string } | null>(null);

  useEffect(() => {
    if (!actionError) return;
    const t = setTimeout(() => setActionError(null), 5000);
    return () => clearTimeout(t);
  }, [actionError]);

  // -------------------------------------------------------------------------
  // Action handlers — optimistic update fires instantly
  // -------------------------------------------------------------------------

  const handleFlagVip = (guestId: string, value: boolean) => {
    startTransition(async () => {
      updateOptimistic({ type: "flag_vip", guestId, value });
      const fd = new FormData();
      fd.set("guestId", guestId);
      fd.set("flag", "vip");
      fd.set("value", String(value));
      try {
        await flagGuestAction(fd);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Action failed.");
      }
      router.refresh();
    });
  };

  const handleFlagBlacklist = (guestId: string, value: boolean) => {
    startTransition(async () => {
      updateOptimistic({ type: "flag_blacklist", guestId, value });
      const fd = new FormData();
      fd.set("guestId", guestId);
      fd.set("flag", "blacklisted");
      fd.set("value", String(value));
      try {
        await flagGuestAction(fd);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Action failed.");
      }
      router.refresh();
    });
  };

  const handleUpdateGuest = async (guestId: string, formData: FormData): Promise<void> => {
    const updates: Partial<Guest> = {
      fullName: String(formData.get("fullName") ?? "").trim(),
      phone: String(formData.get("phone") ?? "").trim() || undefined,
      email: String(formData.get("email") ?? "").trim() || undefined,
      nationality: String(formData.get("nationality") ?? "").trim() || undefined,
      idType: String(formData.get("idType") ?? "").trim() || undefined,
      idNumber: String(formData.get("idNumber") ?? "").trim() || undefined,
      notes: String(formData.get("notes") ?? "").trim() || undefined,
    };
    startTransition(async () => {
      updateOptimistic({ type: "update_guest", guestId, updates });
      try {
        await updateGuestAction(formData);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Failed to save.");
      }
      router.refresh();
    });
  };

  const handleMerge = (targetGuestId: string, sourceGuestId: string) => {
    startTransition(async () => {
      updateOptimistic({ type: "merge", sourceGuestId });
      const fd = new FormData();
      fd.set("targetGuestId", targetGuestId);
      fd.set("sourceGuestId", sourceGuestId);
      try {
        await mergeGuestsAction(fd);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Merge failed.");
      }
      router.refresh();
    });
  };

  // -------------------------------------------------------------------------
  // Derived state — all from optimisticProfiles
  // -------------------------------------------------------------------------

  const kpis = useMemo(() => ({
    total: optimisticProfiles.length,
    inHouse: optimisticProfiles.filter((p) => p.currentStatus === "in_house").length,
    returning: optimisticProfiles.filter((p) => p.visitCount >= 2).length,
    vip: optimisticProfiles.filter((p) => p.guest.isVip).length,
  }), [optimisticProfiles]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return optimisticProfiles
      .filter((p) => {
        if (filter === "in_house" && p.currentStatus !== "in_house") return false;
        if (filter === "upcoming" && p.currentStatus !== "upcoming") return false;
        if (filter === "returning" && p.visitCount < 2) return false;
        if (filter === "vip" && !p.guest.isVip) return false;
        if (filter === "blacklisted" && !p.guest.isBlacklisted) return false;
        if (!q) return true;
        return (
          p.guest.fullName.toLowerCase().includes(q) ||
          (p.guest.phone ?? "").toLowerCase().includes(q) ||
          (p.guest.email ?? "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.guest.fullName.localeCompare(b.guest.fullName));
  }, [optimisticProfiles, query, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const selectedProfile = useMemo(
    () => optimisticProfiles.find((p) => p.guest.id === selectedGuestId) ?? null,
    [optimisticProfiles, selectedGuestId],
  );

  return (
    <div className="space-y-4">
      {/* KPI strip */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard icon={Users} label="Total Guests" value={String(kpis.total)} color="blue" />
        <KpiCard icon={UserCheck} label="In-House Now" value={String(kpis.inHouse)} color="emerald" />
        <KpiCard icon={Repeat2} label="Returning Guests" value={String(kpis.returning)} color="violet" />
        <KpiCard icon={Crown} label="VIP Guests" value={String(kpis.vip)} color="amber" />
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Guest Directory</CardTitle>
            <span className="text-xs text-muted-foreground">
              {filtered.length} guest{filtered.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="grid gap-2 lg:grid-cols-12">
            <div className="relative lg:col-span-5">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                className="pl-8"
                placeholder="Search by name, phone, or email"
              />
            </div>
            <div className="lg:col-span-3">
              <Select value={filter} onValueChange={(v) => { if (v) { setFilter(v as Filter); setPage(1); } }}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Guests</SelectItem>
                  <SelectItem value="in_house">In-House</SelectItem>
                  <SelectItem value="upcoming">Upcoming</SelectItem>
                  <SelectItem value="returning">Returning (2+ stays)</SelectItem>
                  <SelectItem value="vip">VIP</SelectItem>
                  <SelectItem value="blacklisted">Blacklisted</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              type="button"
              variant="ghost"
              className="justify-start lg:col-span-2"
              onClick={() => { setQuery(""); setFilter("all"); setPage(1); }}
            >
              Reset
            </Button>
          </div>

          {actionError && <p className="text-xs text-destructive">{actionError}</p>}
          {mergeTarget && (
            <div className="flex items-center gap-3 rounded-lg border border-violet-300 bg-violet-50 px-3 py-2 text-sm">
              <GitMergeIcon className="size-4 text-violet-600 shrink-0" />
              <span className="text-violet-800">
                <strong>{mergeTarget.name}</strong> selected as merge target. Now click the merge icon on the duplicate record to merge it in.
              </span>
              <Button size="sm" variant="ghost" className="ml-auto text-violet-700 h-7 px-2" onClick={() => setMergeTarget(null)}>
                Cancel
              </Button>
            </div>
          )}
        </CardHeader>

        <Separator />

        <CardContent className="space-y-3 pt-4">
          <div className="overflow-x-auto rounded-lg border border-border/70">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow>
                  <TableHead>Guest</TableHead>
                  <TableHead>Stays</TableHead>
                  <TableHead>Total Nights</TableHead>
                  <TableHead>Total Spent</TableHead>
                  <TableHead>Last Stay</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-28 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                      No guests match these filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  pageRows.map((profile) => (
                    <TableRow
                      key={profile.guest.id}
                      className="cursor-pointer hover:bg-muted/40"
                      onClick={() => setSelectedGuestId(profile.guest.id)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <GuestAvatar name={profile.guest.fullName} isVip={profile.guest.isVip} isBlacklisted={profile.guest.isBlacklisted} />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="font-medium leading-tight">{profile.guest.fullName}</p>
                              {profile.guest.isVip && <Crown className="h-3 w-3 text-amber-500" />}
                              {profile.guest.isBlacklisted && <ShieldAlert className="h-3 w-3 text-destructive" />}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {profile.guest.phone ?? profile.guest.email ?? "No contact"}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell><span className="text-sm">{profile.visitCount}</span></TableCell>
                      <TableCell><span className="text-sm">{profile.totalNights}</span></TableCell>
                      <TableCell><span className="text-sm">{formatInr(profile.totalSpent)}</span></TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">
                          {profile.lastStay ? formatDate(profile.lastStay) : "—"}
                        </span>
                      </TableCell>
                      <TableCell>
                        {profile.currentStatus ? (
                          <Badge variant="outline" className={statusBadgeClass(profile.currentStatus)}>
                            {titleFromStatus(profile.currentStatus)}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          <Tooltip>
                            <TooltipTrigger render={<span className="inline-flex" />}>
                              <Button
                                size="sm"
                                variant="ghost"
                                className={cn("h-7 w-7 p-0", profile.guest.isVip ? "text-amber-500" : "text-muted-foreground")}
                                onClick={() => handleFlagVip(profile.guest.id, !profile.guest.isVip)}
                              >
                                <Star className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{profile.guest.isVip ? "Remove VIP" : "Mark VIP"}</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger render={<span className="inline-flex" />}>
                              <Button
                                size="sm"
                                variant="ghost"
                                className={cn("h-7 w-7 p-0", profile.guest.isBlacklisted ? "text-destructive" : "text-muted-foreground")}
                                onClick={() =>
                                  setBlacklistTarget({
                                    guestId: profile.guest.id,
                                    name: profile.guest.fullName,
                                    value: !profile.guest.isBlacklisted,
                                  })
                                }
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{profile.guest.isBlacklisted ? "Remove blacklist" : "Blacklist"}</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger render={<span className="inline-flex" />}>
                              <Button
                                size="sm"
                                variant="ghost"
                                className={cn(
                                  "h-7 w-7 p-0",
                                  mergeTarget?.guestId === profile.guest.id
                                    ? "text-violet-600 bg-violet-50"
                                    : "text-muted-foreground",
                                )}
                                onClick={() => {
                                  if (!mergeTarget) {
                                    setMergeTarget({ guestId: profile.guest.id, name: profile.guest.fullName });
                                  } else if (mergeTarget.guestId === profile.guest.id) {
                                    setMergeTarget(null);
                                  } else {
                                    setMergeSource({ guestId: profile.guest.id, name: profile.guest.fullName });
                                  }
                                }}
                              >
                                <GitMergeIcon className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              {!mergeTarget
                                ? "Select as merge target"
                                : mergeTarget.guestId === profile.guest.id
                                ? "Cancel merge selection"
                                : `Merge this guest into ${mergeTarget.name}`}
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Page {currentPage} of {totalPages}</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage((p) => Math.max(p - 1, 1))}>
                Prev
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={currentPage >= totalPages} onClick={() => setPage((p) => Math.min(p + 1, totalPages))}>
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Detail drawer */}
      <Sheet open={!!selectedProfile} onOpenChange={(open) => { if (!open) setSelectedGuestId(null); }}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
          {selectedProfile && (
            <GuestDetailPane
              profile={selectedProfile}
              onFlagVip={handleFlagVip}
              onFlagBlacklist={(guestId, name, value) => setBlacklistTarget({ guestId, name, value })}
              onUpdateGuest={handleUpdateGuest}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Merge confirm dialog */}
      <Dialog
        open={!!mergeSource && !!mergeTarget}
        onOpenChange={(open) => { if (!open) { setMergeSource(null); } }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Merge Guest Records</DialogTitle>
            <DialogDescription>
              <strong>{mergeSource?.name}</strong> will be merged into <strong>{mergeTarget?.name}</strong>.
              All stays and history from the duplicate will move to the target record.
              The duplicate record will be permanently deleted. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMergeSource(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!mergeTarget || !mergeSource) return;
                const { guestId: targetId } = mergeTarget;
                const { guestId: sourceId } = mergeSource;
                setMergeSource(null);
                setMergeTarget(null);
                handleMerge(targetId, sourceId);
              }}
            >
              Merge & Delete Duplicate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Blacklist confirm dialog */}
      <Dialog open={!!blacklistTarget} onOpenChange={(open) => { if (!open) setBlacklistTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{blacklistTarget?.value ? "Blacklist Guest" : "Remove from Blacklist"}</DialogTitle>
            <DialogDescription>
              {blacklistTarget?.value
                ? `${blacklistTarget.name} will be flagged. Staff will see a warning before check-in.`
                : `${blacklistTarget?.name} will be removed from the blacklist.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBlacklistTarget(null)}>Cancel</Button>
            <Button
              variant={blacklistTarget?.value ? "destructive" : "default"}
              onClick={() => {
                if (!blacklistTarget) return;
                const { guestId, value } = blacklistTarget;
                setBlacklistTarget(null);
                handleFlagBlacklist(guestId, value);
              }}
            >
              {blacklistTarget?.value ? "Blacklist" : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Guest detail pane
// ---------------------------------------------------------------------------

function GuestDetailPane({
  profile,
  onFlagVip,
  onFlagBlacklist,
  onUpdateGuest,
}: {
  profile: GuestProfile;
  onFlagVip: (guestId: string, value: boolean) => void;
  onFlagBlacklist: (guestId: string, name: string, value: boolean) => void;
  onUpdateGuest: (guestId: string, formData: FormData) => Promise<void>;
}) {
  const [editOpen, setEditOpen] = useState(false);

  return (
    <>
      <SheetHeader>
        <div className="flex items-center gap-3">
          <GuestAvatar name={profile.guest.fullName} isVip={profile.guest.isVip} isBlacklisted={profile.guest.isBlacklisted} size="lg" />
          <div>
            <div className="flex items-center gap-2">
              <SheetTitle>{profile.guest.fullName}</SheetTitle>
              {profile.guest.isVip && <Badge variant="outline" className="border-amber-500 bg-amber-500 text-white text-xs">VIP</Badge>}
              {profile.guest.isBlacklisted && <Badge variant="outline" className="border-red-600 bg-red-600 text-white text-xs">Blacklisted</Badge>}
            </div>
            <SheetDescription>
              {profile.visitCount} stay{profile.visitCount !== 1 ? "s" : ""} · {profile.totalNights} night{profile.totalNights !== 1 ? "s" : ""} · {formatInr(profile.totalSpent)} total
            </SheetDescription>
          </div>
        </div>
      </SheetHeader>

      <div className="space-y-5 px-4 pb-6 pt-2">
        <section className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Contact</p>
          <div className="grid gap-1.5 text-sm">
            <Row label="Phone" value={profile.guest.phone ?? "—"} />
            <Row label="Email" value={profile.guest.email ?? "—"} />
            <Row label="Nationality" value={profile.guest.nationality ?? "—"} />
          </div>
        </section>

        <section className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Identity</p>
          <div className="grid gap-1.5 text-sm">
            <Row label="ID Type" value={profile.guest.idType ? titleFromStatus(profile.guest.idType) : "—"} />
            <Row label="ID Number" value={profile.guest.idNumber ?? "—"} />
          </div>
        </section>

        {profile.guest.notes && (
          <section className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Notes</p>
            <p className="text-sm text-muted-foreground">{profile.guest.notes}</p>
          </section>
        )}

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" />
            Edit Profile
          </Button>
          <Button
            size="sm"
            variant="outline"
            className={profile.guest.isVip ? "text-amber-600 border-amber-200" : ""}
            onClick={() => onFlagVip(profile.guest.id, !profile.guest.isVip)}
          >
            <Star className="mr-1.5 h-3.5 w-3.5" />
            {profile.guest.isVip ? "Remove VIP" : "Mark VIP"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className={profile.guest.isBlacklisted ? "border-red-200 text-destructive" : ""}
            onClick={() => onFlagBlacklist(profile.guest.id, profile.guest.fullName, !profile.guest.isBlacklisted)}
          >
            <Ban className="mr-1.5 h-3.5 w-3.5" />
            {profile.guest.isBlacklisted ? "Remove Blacklist" : "Blacklist"}
          </Button>
        </div>

        <Separator />

        <section className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Stay History ({profile.reservations.length})
          </p>
          {profile.reservations.length === 0 ? (
            <p className="text-xs text-muted-foreground">No stays yet.</p>
          ) : (
            <div className="space-y-2">
              {profile.reservations.map((r) => (
                <div key={r.id} className="rounded-lg border border-border/60 p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{formatDate(r.checkInDate)} → {formatDate(r.checkOutDate)}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.nights} night{r.nights !== 1 ? "s" : ""} · {titleFromStatus(r.source)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge variant="outline" className={statusBadgeClass(r.status)}>
                        {titleFromStatus(r.status)}
                      </Badge>
                      {r.amountPaid > 0 && (
                        <span className="text-xs text-muted-foreground">{formatInr(r.amountPaid)} paid</span>
                      )}
                      {r.balanceDue > 0 && (
                        <span className="text-xs font-semibold text-destructive">{formatInr(r.balanceDue)} due</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Edit profile sheet */}
      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Edit Guest Profile</SheetTitle>
            <SheetDescription>{profile.guest.fullName}</SheetDescription>
          </SheetHeader>
          <form
            className="grid h-full grid-rows-[1fr_auto]"
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              await onUpdateGuest(profile.guest.id, fd);
              setEditOpen(false);
            }}
          >
            <div className="space-y-4 px-4 pb-6 pt-2">
              <input type="hidden" name="guestId" value={profile.guest.id} />

              <FieldGroup label="Contact">
                <FieldRow>
                  <FieldLabel>Full Name</FieldLabel>
                  <Input name="fullName" defaultValue={profile.guest.fullName} required />
                </FieldRow>
                <FieldRow>
                  <FieldLabel>Phone</FieldLabel>
                  <Input name="phone" placeholder="+91-XXXXXXXXXX" defaultValue={profile.guest.phone} />
                </FieldRow>
                <FieldRow>
                  <FieldLabel>Email</FieldLabel>
                  <Input name="email" type="email" placeholder="guest@example.com" defaultValue={profile.guest.email} />
                </FieldRow>
                <FieldRow>
                  <FieldLabel>Nationality</FieldLabel>
                  <Input name="nationality" placeholder="e.g. Indian, British…" defaultValue={profile.guest.nationality} />
                </FieldRow>
              </FieldGroup>

              <FieldGroup label="Identity (for compliance)">
                <FieldRow>
                  <FieldLabel>ID Type</FieldLabel>
                  <Select name="idType" defaultValue={profile.guest.idType ?? ""}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select ID type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">None</SelectItem>
                      <SelectItem value="Aadhaar">Aadhaar</SelectItem>
                      <SelectItem value="PAN">PAN Card</SelectItem>
                      <SelectItem value="Passport">Passport</SelectItem>
                      <SelectItem value="Driving Licence">Driving Licence</SelectItem>
                      <SelectItem value="Voter ID">Voter ID</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </FieldRow>
                <FieldRow>
                  <FieldLabel>ID Number</FieldLabel>
                  <Input name="idNumber" placeholder="ID number" defaultValue={profile.guest.idNumber} />
                </FieldRow>
              </FieldGroup>

              <FieldGroup label="Notes">
                <Input name="notes" placeholder="Special requests, preferences…" defaultValue={profile.guest.notes} />
              </FieldGroup>
            </div>

            <div className="flex justify-end gap-2 border-t border-border/70 px-4 py-3">
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
              <Button type="submit">Save Changes</Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}

// ---------------------------------------------------------------------------
// Small helpers & sub-components
// ---------------------------------------------------------------------------

const kpiColors = {
  blue:    { icon: "text-blue-500",    value: "text-blue-600"    },
  emerald: { icon: "text-emerald-500", value: "text-emerald-600" },
  violet:  { icon: "text-violet-500",  value: "text-violet-600"  },
  amber:   { icon: "text-amber-500",   value: "text-amber-600"   },
};

function KpiCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color: keyof typeof kpiColors;
}) {
  const scheme = kpiColors[color];
  return (
    <Card>
      <CardContent className="px-4 py-0.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
          <Icon className={cn("h-3.5 w-3.5 shrink-0", scheme.icon)} />
        </div>
        <p className={cn("mt-1.5 text-2xl font-bold tracking-tight", scheme.value)}>{value}</p>
      </CardContent>
    </Card>
  );
}

function GuestAvatar({
  name,
  isVip,
  isBlacklisted,
  size = "sm",
}: {
  name: string;
  isVip: boolean;
  isBlacklisted: boolean;
  size?: "sm" | "lg";
}) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  const base =
    size === "lg"
      ? "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
      : "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold";

  const color = isBlacklisted
    ? "bg-red-600 text-white"
    : isVip
      ? "bg-amber-500 text-white"
      : "bg-slate-600 text-white";

  return <span className={cn(base, color)}>{initials}</span>;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/40 pb-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}

function FieldGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function FieldRow({ children }: { children: React.ReactNode }) {
  return <div className="space-y-1">{children}</div>;
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

function formatDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function statusBadgeClass(status: ReservationStatus | "in_house" | "upcoming" | "past"): string {
  switch (status) {
    case "confirmed":
    case "upcoming":   return "border-emerald-600 bg-emerald-600 text-white";
    case "checked_in":
    case "in_house":   return "border-blue-600 bg-blue-600 text-white";
    case "checked_out":
    case "past":       return "border-zinc-500 bg-zinc-500 text-white";
    case "cancelled":  return "border-zinc-400 bg-zinc-400 text-white";
    case "no_show":    return "border-red-600 bg-red-600 text-white";
    default:           return "border-zinc-500 bg-zinc-500 text-white";
  }
}
