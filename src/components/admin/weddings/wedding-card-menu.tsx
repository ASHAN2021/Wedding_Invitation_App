"use client";

import { Archive, ArchiveRestore, Copy, MoreHorizontal, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { WeddingStatus } from "@/generated/prisma/enums";
import { DELETE_CONFIRM_WORD } from "@/lib/validation/wedding";
import { deleteWedding, duplicateWedding, setWeddingArchived } from "@/lib/weddings/actions";

export function WeddingCardMenu({
  weddingId,
  name,
  status,
  can,
}: {
  weddingId: string;
  name: string;
  status: WeddingStatus;
  can: { archive: boolean; duplicate: boolean; delete: boolean };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirm, setConfirm] = useState("");

  if (!can.archive && !can.duplicate && !can.delete) return null;
  const archived = status === "ARCHIVED";

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    startTransition(async () => {
      const result = await fn();
      if (result.ok) toast.success(success);
      else toast.error(result.error);
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Actions for ${name}`} disabled={pending}>
            <MoreHorizontal aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {can.duplicate ? (
            <DropdownMenuItem
              onSelect={() =>
                startTransition(async () => {
                  const result = await duplicateWedding({ weddingId });
                  if (!result.ok) return void toast.error(result.error);
                  toast.success("Copy created as a draft (guests were not copied).");
                  router.push(`/admin/weddings/${result.data.id}`);
                })
              }
            >
              <Copy aria-hidden /> Duplicate
            </DropdownMenuItem>
          ) : null}
          {can.archive ? (
            <DropdownMenuItem
              onSelect={() =>
                run(
                  () => setWeddingArchived({ weddingId, archived: !archived }),
                  archived ? "Wedding restored." : "Wedding archived.",
                )
              }
            >
              {archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
              {archived ? "Unarchive" : "Archive"}
            </DropdownMenuItem>
          ) : null}
          {can.delete ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
                <Trash2 aria-hidden /> Delete…
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog
        open={deleteOpen}
        onOpenChange={(open) => {
          setDeleteOpen(open);
          setConfirm("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {name}?</DialogTitle>
            <DialogDescription>
              The invitation links stop working and the wedding disappears from the admin panel.
              Type <strong>{DELETE_CONFIRM_WORD}</strong> to confirm.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor={`confirm-${weddingId}`}>Confirmation</Label>
            <Input
              id={`confirm-${weddingId}`}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="off"
              placeholder={DELETE_CONFIRM_WORD}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={confirm !== DELETE_CONFIRM_WORD || pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await deleteWedding({ weddingId, confirm });
                  if (!result.ok) return void toast.error(result.error);
                  toast.success("Wedding deleted.");
                  setDeleteOpen(false);
                })
              }
            >
              Delete wedding
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
