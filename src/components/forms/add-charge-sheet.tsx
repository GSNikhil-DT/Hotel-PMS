"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const QUICK_CHARGES = [
  { label: "Late Checkout", amount: 500 },
  { label: "Laundry", amount: 200 },
  { label: "Food & Beverage", amount: 300 },
  { label: "Room Damage", amount: 1000 },
  { label: "Extra Bed", amount: 400 },
];

type AddChargeSheetProps = {
  folioId: string;
  guestName: string;
  action: (formData: FormData) => void | Promise<void>;
};

export function AddChargeSheet({ folioId, guestName, action }: AddChargeSheetProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");

  function applyQuick(label: string, amt: number) {
    setDescription(label);
    setAmount(String(amt));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await action(fd);
      setOpen(false);
      setDescription("");
      setAmount("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add charge. Please try again.");
    }
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className={buttonVariants({ variant: "outline", size: "sm" })}>
        <PlusIcon className="size-3.5 mr-1" /> Add Charge
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-sm">
        <SheetHeader>
          <SheetTitle>Add Charge</SheetTitle>
          <SheetDescription>{guestName}</SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 px-4 pt-4 pb-6">
          <input type="hidden" name="folioId" value={folioId} />

          <div className="flex flex-wrap gap-2">
            {QUICK_CHARGES.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => applyQuick(q.label, q.amount)}
                className="text-xs px-2.5 py-1 rounded-full border border-border bg-muted hover:bg-muted/80 transition-colors"
              >
                {q.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Description</label>
            <Input
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Late checkout fee"
              required
              minLength={2}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Amount (₹)</label>
            <Input
              name="amount"
              type="number"
              min={1}
              step={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 500"
              required
            />
          </div>

          <SheetFooter className="px-0 mt-auto gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1">
              Add to Folio
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
