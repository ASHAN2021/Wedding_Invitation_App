"use client";

import { Copy, ExternalLink, Pencil, RefreshCw, Trash2, TriangleAlert } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { InviteStatus, RsvpStatus, Side } from "@/generated/prisma/enums";
import { getGuestDetail, type GuestDetail } from "@/lib/guests/actions";
import { LANG_LABEL, RSVP_STATUS_LABEL, SIDE_LABEL } from "@/lib/guests/labels";
import { formatPhone } from "@/lib/phone";
import { formatDateTime } from "@/lib/time";

import { InviteBadge, RsvpBadge } from "./guest-badges";

const SOURCE_LABEL: Record<string, string> = {
  ADMIN: "Added by an admin",
  IMPORT: "Imported",
  PUBLIC: "Replied on the general link",
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8.5rem_1fr] gap-2 py-1 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-1 border-t pt-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** Guest details (Section 6.4): info, link, open history, RSVP answers and change history. */
export function GuestDrawer({
  weddingId,
  guestId,
  version,
  canEdit,
  onClose,
  onEdit,
  onRegenerate,
  onDelete,
}: {
  weddingId: string;
  guestId: string | null;
  /** Changes when the guest changes, to load the details again. */
  version?: string;
  canEdit: boolean;
  onClose: () => void;
  onEdit: () => void;
  onRegenerate: () => void;
  onDelete: () => void;
}) {
  // Results are keyed by guest, so a stale answer for another guest is never shown.
  const [loaded, setLoaded] = useState<{ id: string; detail?: GuestDetail; error?: string } | null>(
    null,
  );

  useEffect(() => {
    if (!guestId) return;
    let cancelled = false;
    void getGuestDetail({ weddingId, guestId }).then((result) => {
      if (cancelled) return;
      setLoaded(
        result.ok ? { id: guestId, detail: result.data } : { id: guestId, error: result.error },
      );
    });
    return () => {
      cancelled = true;
    };
  }, [weddingId, guestId, version]);

  const current = loaded && loaded.id === guestId ? loaded : null;
  const d = current?.detail ?? null;
  const error = current?.error ?? null;
  const when = (date: Date | null) => (date ? formatDateTime(new Date(date)) : "–");

  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied.");
    } catch {
      toast.error("Could not copy. Select the link and copy it.");
    }
  };

  return (
    <Sheet open={guestId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="break-words">{d?.displayName ?? "Guest"}</SheetTitle>
          <SheetDescription>{d ? SOURCE_LABEL[d.source] : "Loading…"}</SheetDescription>
        </SheetHeader>

        <div className="grid gap-4 px-4 pb-6">
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : !d ? (
            <div className="grid gap-3" aria-busy="true">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <InviteBadge status={d.inviteStatus as InviteStatus} />
                <RsvpBadge status={(d.rsvp?.status ?? "NO_REPLY") as RsvpStatus} />
              </div>

              {d.link ? (
                <div className="grid gap-2">
                  <label htmlFor="guest-link" className="text-sm font-medium">
                    Personal link
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id="guest-link"
                      className="min-w-0"
                      readOnly
                      value={d.link}
                      onFocus={(e) => e.target.select()}
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => void copy(d.link as string)}
                      aria-label="Copy link"
                    >
                      <Copy aria-hidden />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <a href={d.link} target="_blank" rel="noopener">
                        <ExternalLink aria-hidden /> Open as this guest
                      </a>
                    </Button>
                    <Button variant="outline" size="sm" onClick={onEdit}>
                      <Pencil aria-hidden /> Edit
                    </Button>
                    <Button variant="outline" size="sm" onClick={onRegenerate}>
                      <RefreshCw aria-hidden /> New link code
                    </Button>
                    <Button variant="destructive" size="sm" onClick={onDelete}>
                      <Trash2 aria-hidden /> Delete
                    </Button>
                  </div>
                </div>
              ) : null}

              <Section title="Details">
                <dl>
                  {d.link !== null ? (
                    <Row label="Phone">{d.phoneE164 ? formatPhone(d.phoneE164) : "–"}</Row>
                  ) : null}
                  <Row label="Side">{SIDE_LABEL[d.side as Side]}</Row>
                  <Row label="Group">{d.groupName ?? "–"}</Row>
                  <Row label="Max seats">{d.maxSeats}</Row>
                  <Row label="Language">{d.lang ? LANG_LABEL[d.lang] : "Wedding default"}</Row>
                  {canEdit ? <Row label="Notes">{d.notes ?? "–"}</Row> : null}
                  <Row label="Added">{when(d.createdAt)}</Row>
                </dl>
              </Section>

              <Section title="Invitation">
                <dl>
                  <Row label="Sent">{when(d.sentAt)}</Row>
                  <Row label="First opened">{when(d.firstOpenedAt)}</Row>
                  <Row label="Last opened">{when(d.lastOpenedAt)}</Row>
                  <Row label="Times opened">{d.openCount}</Row>
                </dl>
              </Section>

              <Section title="Reply">
                {d.rsvp ? (
                  <dl>
                    <Row label="Answer">{RSVP_STATUS_LABEL[d.rsvp.status as RsvpStatus]}</Row>
                    {d.rsvp.status !== "NOT_ATTENDING" ? (
                      <Row label="People">
                        <span className="inline-flex items-center gap-1">
                          {d.rsvp.peopleCount}
                          {d.rsvp.overSeats ? (
                            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                              <TriangleAlert className="size-4" aria-hidden /> more than{" "}
                              {d.maxSeats} seats
                            </span>
                          ) : null}
                        </span>
                      </Row>
                    ) : null}
                    {d.rsvp.meal ? <Row label="Meal">{d.rsvp.meal}</Row> : null}
                    {d.rsvp.dietaryNotes ? <Row label="Dietary">{d.rsvp.dietaryNotes}</Row> : null}
                    {d.rsvp.answers.map((a) => (
                      <Row key={a.question} label={a.question}>
                        {a.answer}
                      </Row>
                    ))}
                    {d.rsvp.wishesMessage ? (
                      <Row label="Wishes">
                        <span className="whitespace-pre-line">{d.rsvp.wishesMessage}</span>
                        <span className="block text-xs text-muted-foreground">
                          {d.rsvp.wishesApproved ? "On the wishes wall" : "Waiting for approval"}
                        </span>
                      </Row>
                    ) : null}
                    <Row label="First replied">{when(d.rsvp.submittedAt)}</Row>
                    <Row label="Last change">{when(d.rsvp.updatedAt)}</Row>
                  </dl>
                ) : (
                  <p className="text-sm text-muted-foreground">No reply yet.</p>
                )}
              </Section>

              {d.history.length > 0 ? (
                <Section title="Reply history">
                  <ol className="grid gap-2 text-sm">
                    {d.history.map((h, i) => (
                      <li key={i} className="grid gap-0.5">
                        <span>
                          {RSVP_STATUS_LABEL[h.status as RsvpStatus]}
                          {h.status !== "NOT_ATTENDING" ? ` · ${h.peopleCount}` : ""}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {when(h.at)} · {h.by}
                        </span>
                      </li>
                    ))}
                  </ol>
                </Section>
              ) : null}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
