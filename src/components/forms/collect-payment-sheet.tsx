"use client";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  return (
    <Sheet>
      <SheetTrigger className={buttonVariants()}>Collect Payment</SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Collect Payment</SheetTitle>
          <SheetDescription>{guestName}</SheetDescription>
        </SheetHeader>

        <form action={action} className="mt-6 grid gap-3 px-4 pb-6">
          <input type="hidden" name="folioId" value={folioId} />
          <Input
            name="amount"
            type="number"
            min={1}
            max={Math.max(maxAmount, 1)}
            defaultValue={Math.max(maxAmount, 1)}
            required
          />
          <select
            name="method"
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs"
            defaultValue="cash"
          >
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="upi">UPI</option>
            <option value="bank_transfer">Bank Transfer</option>
          </select>
          <Button type="submit" className="w-full">
            Confirm Payment
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
