"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SIDE_LABEL } from "@/lib/guests/labels";
import { setWishApproval } from "@/lib/rsvp/admin-actions";
import type { WishRow } from "@/lib/rsvp/admin";
import { cn } from "@/lib/utils";

type Filter = "all" | "waiting" | "shown";
export type WishItem = WishRow & { atText: string };

/** Guests' wishes with approve / hide for the wishes wall (Section 6.6). */
export function WishesList({
  weddingId,
  wishes,
  canEdit,
}: {
  weddingId: string;
  wishes: WishItem[];
  canEdit: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  // Local changes on top of the server list, so the page does not jump while moderating.
  const [approved, setApproved] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Keyed by the reply time too: a wish the guest changes since is judged afresh.
  const key = (w: WishItem) => `${w.guestId}:${w.at}`;
  const isShown = (w: WishItem) => approved[key(w)] ?? w.approved;
  const waiting = wishes.filter((w) => !isShown(w)).length;
  const visible = wishes.filter((w) =>
    filter === "all" ? true : filter === "shown" ? isShown(w) : !isShown(w),
  );

  const toggle = (w: WishItem) => {
    const next = !isShown(w);
    setBusy(w.guestId);
    startTransition(async () => {
      const result = await setWishApproval({ weddingId, guestId: w.guestId, approved: next });
      setBusy(null);
      if (!result.ok) return void toast.error(result.error);
      setApproved((a) => ({ ...a, [key(w)]: next }));
      toast.success(
        next
          ? `${w.displayName}'s wish is on the wishes wall.`
          : `${w.displayName}'s wish is hidden.`,
      );
    });
  };

  const tabs: { key: Filter; label: string }[] = [
    { key: "all", label: `All (${wishes.length})` },
    { key: "waiting", label: `Waiting (${waiting})` },
    { key: "shown", label: `On the wall (${wishes.length - waiting})` },
  ];

  return (
    <div className="grid gap-3">
      <div role="group" aria-label="Show wishes" className="flex flex-wrap gap-1">
        {tabs.map((t) => (
          <Button
            key={t.key}
            size="sm"
            variant={filter === t.key ? "secondary" : "ghost"}
            aria-pressed={filter === t.key}
            onClick={() => setFilter(t.key)}
          >
            {t.label}
          </Button>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          {filter === "waiting" ? "Nothing waiting for approval." : "No wishes here."}
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {visible.map((w) => {
            const shown = isShown(w);
            return (
              <li
                key={w.guestId}
                data-testid="wish"
                className={cn("grid gap-3 rounded-lg border p-4", !shown && "bg-muted/30")}
              >
                <p className="text-sm whitespace-pre-line">“{w.message}”</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{w.displayName}</span> ·{" "}
                    {SIDE_LABEL[w.side]} · {w.atText}
                  </p>
                  <div className="flex items-center gap-2">
                    <Badge variant={shown ? "default" : "secondary"}>
                      {shown ? "On the wall" : "Waiting"}
                    </Badge>
                    {canEdit ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy === w.guestId}
                        onClick={() => toggle(w)}
                      >
                        {shown ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                        {shown ? "Hide" : "Approve"}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
