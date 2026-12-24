"use client";

import { Trash2 } from "lucide-react";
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
import { eraseGuestData } from "@/lib/guests/erase";
import { ERASE_CONFIRM_WORD } from "@/lib/guests/erase-rules";

/** "Delete all guest data" with a typed confirmation (Section 12). */
export function EraseGuestsButton({
  weddingId,
  guestCount,
  allowed,
}: {
  weddingId: string;
  guestCount: number;
  /** False before the wedding date (unless archived). */
  allowed: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="destructive"
        disabled={!allowed || guestCount === 0}
        onClick={() => setOpen(true)}
      >
        <Trash2 aria-hidden /> Delete all guest data
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          {open ? (
            <EraseForm
              weddingId={weddingId}
              guestCount={guestCount}
              onDone={() => setOpen(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function EraseForm({
  weddingId,
  guestCount,
  onDone,
}: {
  weddingId: string;
  guestCount: number;
  onDone: () => void;
}) {
  const id = useId();
  const [word, setWord] = useState("");
  const [pending, startTransition] = useTransition();
  const ready = word.trim() === ERASE_CONFIRM_WORD;

  const erase = () =>
    startTransition(async () => {
      const result = await eraseGuestData({ weddingId, confirm: word.trim() });
      if (!result.ok) return void toast.error(result.error);
      toast.success(
        result.data.count === 1
          ? "1 guest and their data deleted."
          : `${result.data.count} guests and their data deleted.`,
      );
      onDone();
    });

  return (
    <>
      <DialogHeader>
        <DialogTitle>Delete all guest data?</DialogTitle>
        <DialogDescription>
          This permanently deletes {guestCount === 1 ? "1 guest" : `all ${guestCount} guests`} with
          their names, phone numbers, replies, wishes and message history. Personal links stop
          working. This cannot be undone. Export the list first if you want to keep a copy.
        </DialogDescription>
      </DialogHeader>
      <form
        className="grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) erase();
        }}
      >
        <Label htmlFor={id}>Type {ERASE_CONFIRM_WORD} to confirm</Label>
        <Input
          id={id}
          value={word}
          onChange={(e) => setWord(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
      </form>
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button variant="destructive" disabled={!ready || pending} onClick={erase}>
          {pending ? "Deleting…" : "Delete everything"}
        </Button>
      </DialogFooter>
    </>
  );
}
