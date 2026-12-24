"use client";

import { UserPlus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { Lang } from "@/generated/prisma/enums";

import { GuestFormDialog } from "./guest-form-dialog";

export function AddGuestButton({
  weddingId,
  langs,
  groups,
  defaultMaxSeats,
  label = "Add guest",
}: {
  weddingId: string;
  langs: Lang[];
  groups: string[];
  defaultMaxSeats: number;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus aria-hidden /> {label}
      </Button>
      <GuestFormDialog
        weddingId={weddingId}
        langs={langs}
        groups={groups}
        defaultMaxSeats={defaultMaxSeats}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
