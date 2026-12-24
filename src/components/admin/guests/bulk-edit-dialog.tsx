"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Side } from "@/generated/prisma/enums";
import { bulkUpdateGuests } from "@/lib/guests/actions";
import { GROUP_SUGGESTIONS, MAX_SEATS, SIDE_LABEL, SIDES } from "@/lib/guests/labels";

const KEEP = "KEEP";

interface BulkEditProps {
  weddingId: string;
  guestIds: string[];
  groups: string[];
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}

/** Change side, group and/or max seats of the selected guests. Empty fields stay as they are. */
export function BulkEditDialog({ open, ...props }: BulkEditProps & { open: boolean }) {
  return (
    <Dialog open={open} onOpenChange={props.onOpenChange}>
      <DialogContent>{open ? <BulkEditForm {...props} /> : null}</DialogContent>
    </Dialog>
  );
}

function BulkEditForm({ weddingId, guestIds, groups, onOpenChange, onDone }: BulkEditProps) {
  const ids = useId();
  const [pending, startTransition] = useTransition();
  const [side, setSide] = useState<Side | typeof KEEP>(KEEP);
  const [group, setGroup] = useState("");
  const [clearGroup, setClearGroup] = useState(false);
  const [seats, setSeats] = useState("");
  const [warnings, setWarnings] = useState<string[] | null>(null);

  const seatsNumber = seats === "" ? undefined : Number(seats);
  const seatsInvalid =
    seatsNumber !== undefined &&
    (!Number.isInteger(seatsNumber) || seatsNumber < 1 || seatsNumber > MAX_SEATS);
  const changes = {
    ...(side !== KEEP ? { side } : {}),
    ...(clearGroup ? { groupName: "" } : group.trim() ? { groupName: group } : {}),
    ...(seatsNumber !== undefined && !seatsInvalid ? { maxSeats: seatsNumber } : {}),
  };
  const nothing = Object.keys(changes).length === 0;

  const apply = (confirmed: boolean) =>
    startTransition(async () => {
      const result = await bulkUpdateGuests({ weddingId, guestIds, changes, confirmed });
      if (!result.ok) return void toast.error(result.error);
      if (result.data.count === null) return setWarnings(result.data.warnings);
      toast.success(
        `${result.data.count} ${result.data.count === 1 ? "guest" : "guests"} updated.`,
      );
      onOpenChange(false);
      onDone();
    });

  const suggestions = [...new Set([...GROUP_SUGGESTIONS, ...groups])];
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          Change {guestIds.length} {guestIds.length === 1 ? "guest" : "guests"}
        </DialogTitle>
        <DialogDescription>Leave a field empty to keep each guest&apos;s value.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor={`${ids}-side`}>Side</Label>
          <Select value={side} onValueChange={(v) => setSide(v as Side | typeof KEEP)}>
            <SelectTrigger id={`${ids}-side`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={KEEP}>Keep as is</SelectItem>
              {SIDES.map((s) => (
                <SelectItem key={s} value={s}>
                  {SIDE_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${ids}-group`}>Group</Label>
          <Input
            id={`${ids}-group`}
            list={`${ids}-groups`}
            value={group}
            disabled={clearGroup}
            onChange={(e) => setGroup(e.target.value)}
            placeholder="Keep as is"
            maxLength={40}
          />
          <datalist id={`${ids}-groups`}>
            {suggestions.map((g) => (
              <option key={g} value={g} />
            ))}
          </datalist>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={clearGroup}
              onChange={(e) => setClearGroup(e.target.checked)}
            />
            Remove their group
          </label>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${ids}-seats`}>Max seats</Label>
          <Input
            id={`${ids}-seats`}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_SEATS}
            value={seats}
            onChange={(e) => setSeats(e.target.value)}
            placeholder="Keep as is"
            aria-invalid={seatsInvalid || undefined}
          />
          {seatsInvalid ? (
            <p className="text-sm text-destructive" role="alert">
              Enter a whole number from 1 to {MAX_SEATS}.
            </p>
          ) : null}
        </div>
        {warnings ? (
          <div
            role="alert"
            className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
          >
            {warnings.join(" ")}
          </div>
        ) : null}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button
          disabled={pending || nothing || seatsInvalid}
          onClick={() => apply(warnings !== null)}
        >
          {pending ? "Saving…" : warnings ? "Save anyway" : "Apply"}
        </Button>
      </DialogFooter>
    </>
  );
}
