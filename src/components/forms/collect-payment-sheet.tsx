"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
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
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type CollectPaymentSheetProps = {
  folioId: string;
  guestName: string;
  maxAmount: number;
  action: (formData: FormData) => void | Promise<void>;
};

export function CollectPaymentSheet({ folioId, guestName, maxAmount, action }: CollectPaymentSheetProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(Math.max(maxAmount, 1)));
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");

  function handleOpenChange(next: boolean) {
    if (next) { setAmount(String(Math.max(maxAmount, 1))); setReference(""); }
    setOpen(next);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await action(fd);
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not record payment. Please try again.");
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger className={buttonVariants({ size: "sm" })}>Collect Payment</SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Collect Payment</SheetTitle>
          <SheetDescription>{guestName}</SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-6 grid gap-3 px-4 pb-6">
          <input type="hidden" name="folioId" value={folioId} />
          <Input
            name="amount"
            type="number"
            min={1}
            max={Math.max(maxAmount, 1)}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
          <Select name="method" value={method} onValueChange={(v) => v && setMethod(v)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="cash">Cash</SelectItem>
              <SelectItem value="card">Card</SelectItem>
              <SelectItem value="upi">UPI</SelectItem>
              <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
            </SelectContent>
          </Select>
          {method !== "cash" && (
            <Input
              name="reference"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={method === "upi" ? "UTR / UPI reference" : method === "card" ? "Last 4 digits / approval code" : "Transaction reference"}
            />
          )}
          <Button type="submit" className="w-full">
            Confirm Payment
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
