"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Copy,
  ExternalLink,
  Eye,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Lang } from "@/generated/prisma/enums";
import { deleteGuests, regenerateGuestCode } from "@/lib/guests/actions";
import { LANG_LABEL, SIDE_LABEL } from "@/lib/guests/labels";
import type { GuestRow } from "@/lib/guests/queries";
import { appBaseUrl, invitePath } from "@/lib/invitation/links";
import { formatPhone } from "@/lib/phone";

import { BulkEditDialog } from "./bulk-edit-dialog";
import { ConfirmDialog } from "./confirm-dialog";
import { InviteBadge, RsvpBadge } from "./guest-badges";
import { GuestDrawer } from "./guest-drawer";
import { GuestFormDialog } from "./guest-form-dialog";
import { guestListHref, type ListQuery } from "./list-query";

type Confirm =
  { kind: "delete"; guests: GuestRow[] } | { kind: "regenerate"; guest: GuestRow } | null;

export function GuestsTable({
  weddingId,
  weddingPath,
  pathname,
  query,
  rows,
  canEdit,
  langs,
  groups,
  defaultMaxSeats,
}: {
  weddingId: string;
  /** Custom link name or wedding code, for guest links. */
  weddingPath: string;
  pathname: string;
  query: ListQuery;
  rows: GuestRow[];
  canEdit: boolean;
  langs: Lang[];
  groups: string[];
  defaultMaxSeats: number;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<GuestRow | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  // Rows can disappear (deleted, filtered out): only count what is on this page.
  const selectedRows = rows.filter((r) => selected.has(r.id));
  const allSelected = rows.length > 0 && selectedRows.length === rows.length;
  const toggle = (id: string, on: boolean) =>
    setSelected((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const linkFor = (code: string) => `${appBaseUrl()}${invitePath(weddingPath, code)}`;
  const copyLink = async (g: GuestRow) => {
    try {
      await navigator.clipboard.writeText(linkFor(g.guestCode));
      toast.success(`Link for ${g.displayName} copied.`);
    } catch {
      toast.error("Could not copy. Open the guest's details and copy the link from there.");
    }
  };

  const runConfirm = () => {
    if (!confirm) return;
    startTransition(async () => {
      if (confirm.kind === "delete") {
        const result = await deleteGuests({
          weddingId,
          guestIds: confirm.guests.map((g) => g.id),
        });
        if (!result.ok) return void toast.error(result.error);
        toast.success(
          result.data.count === 1 ? "Guest deleted." : `${result.data.count} guests deleted.`,
        );
        setSelected(new Set());
        if (confirm.guests.some((g) => g.id === detailId)) setDetailId(null);
      } else {
        const result = await regenerateGuestCode({ weddingId, guestId: confirm.guest.id });
        if (!result.ok) return void toast.error(result.error);
        try {
          await navigator.clipboard.writeText(result.data.link);
          toast.success("New link created and copied. The old link no longer shows this guest.");
        } catch {
          toast.success("New link created. The old link no longer shows this guest.");
        }
      }
      setConfirm(null);
    });
  };

  const sortHeader = (key: string, label: string, className = "") => {
    const active = query.sort === key || (!query.sort && key === "created");
    const dir = active ? (query.dir ?? "asc") : undefined;
    const next = active && dir === "asc" ? "desc" : "asc";
    const Icon = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
    return (
      <th
        scope="col"
        className={`px-3 py-2 text-left font-medium ${className}`}
        aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined}
      >
        <Link
          href={guestListHref(pathname, { ...query, sort: key, dir: next, page: undefined })}
          scroll={false}
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          {label}
          <Icon className="size-3.5 opacity-60" aria-hidden />
        </Link>
      </th>
    );
  };

  const actions = (g: GuestRow) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Actions for ${g.displayName}`}>
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => setDetailId(g.id)}>
          <Eye aria-hidden /> Details and history
        </DropdownMenuItem>
        {canEdit ? (
          <>
            <DropdownMenuItem onSelect={() => setEditing(g)}>
              <Pencil aria-hidden /> Edit
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void copyLink(g)}>
              <Copy aria-hidden /> Copy link
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={invitePath(weddingPath, g.guestCode)} target="_blank" rel="noopener">
                <ExternalLink aria-hidden /> Open invitation as this guest
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setConfirm({ kind: "regenerate", guest: g })}>
              <RefreshCw aria-hidden /> New link code
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setConfirm({ kind: "delete", guests: [g] })}
            >
              <Trash2 aria-hidden /> Delete
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const nameCell = (g: GuestRow) => (
    <button
      type="button"
      onClick={() => setDetailId(g.id)}
      className="text-left font-medium break-words hover:underline"
    >
      {g.displayName}
    </button>
  );

  const coming = (g: GuestRow) =>
    g.coming === null ? (
      <span className="text-muted-foreground">–</span>
    ) : (
      <span className="inline-flex items-center gap-1">
        {g.coming}
        {g.coming > g.maxSeats ? (
          <TriangleAlert
            className="size-4 text-amber-600"
            aria-label={`More than the ${g.maxSeats} seats reserved`}
          />
        ) : null}
      </span>
    );

  const replied = (list: GuestRow[]) => list.filter((g) => g.rsvpStatus !== "NO_REPLY").length;

  return (
    <>
      {canEdit && selectedRows.length > 0 ? (
        <div
          role="region"
          aria-label="Bulk actions"
          className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-background p-2 shadow-sm"
        >
          <span className="px-2 text-sm font-medium">{selectedRows.length} selected</span>
          <Button size="sm" variant="outline" onClick={() => setBulkOpen(true)}>
            <Pencil aria-hidden /> Change side, group or seats
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => setConfirm({ kind: "delete", guests: selectedRows })}
          >
            <Trash2 aria-hidden /> Delete
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Clear selection
          </Button>
        </div>
      ) : null}

      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-lg border md:block">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
            <tr>
              {canEdit ? (
                <th scope="col" className="w-10 px-3 py-2">
                  <Checkbox
                    checked={allSelected ? true : selectedRows.length > 0 ? "indeterminate" : false}
                    onCheckedChange={(on) =>
                      setSelected(on === true ? new Set(rows.map((r) => r.id)) : new Set())
                    }
                    aria-label="Select all guests on this page"
                  />
                </th>
              ) : null}
              {sortHeader("name", "Name")}
              {canEdit ? sortHeader("phone", "Phone") : null}
              {sortHeader("side", "Side", "hidden lg:table-cell")}
              {sortHeader("group", "Group")}
              {sortHeader("seats", "Seats")}
              {sortHeader("lang", "Language", "hidden xl:table-cell")}
              {sortHeader("invite", "Invite")}
              {sortHeader("rsvp", "RSVP")}
              {sortHeader("coming", "Coming")}
              <th scope="col" className="w-12 px-3 py-2">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((g) => (
              <tr key={g.id} data-testid={`guest-row-${g.guestCode}`} className="hover:bg-muted/30">
                {canEdit ? (
                  <td className="px-3 py-2">
                    <Checkbox
                      checked={selected.has(g.id)}
                      onCheckedChange={(on) => toggle(g.id, on === true)}
                      aria-label={`Select ${g.displayName}`}
                    />
                  </td>
                ) : null}
                <td className="max-w-64 px-3 py-2">{nameCell(g)}</td>
                {canEdit ? (
                  <td className="px-3 py-2 whitespace-nowrap">
                    {g.phoneE164 ? (
                      formatPhone(g.phoneE164)
                    ) : (
                      <span className="text-muted-foreground">–</span>
                    )}
                  </td>
                ) : null}
                <td className="hidden px-3 py-2 lg:table-cell">{SIDE_LABEL[g.side]}</td>
                <td className="px-3 py-2">
                  {g.groupName ?? <span className="text-muted-foreground">–</span>}
                </td>
                <td className="px-3 py-2">{g.maxSeats}</td>
                <td className="hidden px-3 py-2 xl:table-cell">
                  {g.lang ? (
                    LANG_LABEL[g.lang]
                  ) : (
                    <span className="text-muted-foreground">Default</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <InviteBadge status={g.inviteStatus} />
                </td>
                <td className="px-3 py-2">
                  <RsvpBadge status={g.rsvpStatus} />
                </td>
                <td className="px-3 py-2">{coming(g)}</td>
                <td className="px-3 py-2">{actions(g)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phone cards */}
      <ul className="grid gap-2 md:hidden">
        {rows.map((g) => (
          <li
            key={g.id}
            data-testid={`guest-card-${g.guestCode}`}
            className="grid gap-2 rounded-lg border p-3"
          >
            <div className="flex items-start gap-3">
              {canEdit ? (
                <Checkbox
                  className="mt-1"
                  checked={selected.has(g.id)}
                  onCheckedChange={(on) => toggle(g.id, on === true)}
                  aria-label={`Select ${g.displayName}`}
                />
              ) : null}
              <div className="grid min-w-0 flex-1 gap-0.5">
                {nameCell(g)}
                <span className="text-sm text-muted-foreground">
                  {[
                    g.phoneE164 ? formatPhone(g.phoneE164) : null,
                    g.groupName,
                    SIDE_LABEL[g.side],
                    `${g.maxSeats} ${g.maxSeats === 1 ? "seat" : "seats"}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              {actions(g)}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <InviteBadge status={g.inviteStatus} />
              <RsvpBadge status={g.rsvpStatus} />
              {g.coming !== null ? <span>Coming: {coming(g)}</span> : null}
            </div>
          </li>
        ))}
      </ul>

      <GuestFormDialog
        weddingId={weddingId}
        langs={langs}
        groups={groups}
        defaultMaxSeats={defaultMaxSeats}
        guest={editing}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      />

      <GuestDrawer
        weddingId={weddingId}
        guestId={detailId}
        version={rows.find((r) => r.id === detailId)?.updatedAt}
        canEdit={canEdit}
        onClose={() => setDetailId(null)}
        onEdit={() => {
          const g = rows.find((r) => r.id === detailId);
          if (g) setEditing(g);
        }}
        onRegenerate={() => {
          const g = rows.find((r) => r.id === detailId);
          if (g) setConfirm({ kind: "regenerate", guest: g });
        }}
        onDelete={() => {
          const g = rows.find((r) => r.id === detailId);
          if (g) setConfirm({ kind: "delete", guests: [g] });
        }}
      />

      <BulkEditDialog
        weddingId={weddingId}
        guestIds={selectedRows.map((g) => g.id)}
        groups={groups}
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        onDone={() => setSelected(new Set())}
      />

      <ConfirmDialog
        open={confirm !== null}
        pending={pending}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirm}
        {...(confirm?.kind === "delete"
          ? {
              title:
                confirm.guests.length === 1
                  ? `Delete ${confirm.guests[0]?.displayName}?`
                  : `Delete ${confirm.guests.length} guests?`,
              description:
                replied(confirm.guests) > 0
                  ? `${replied(confirm.guests) === 1 && confirm.guests.length === 1 ? "This guest has" : `${replied(confirm.guests)} of them have`} already replied. Their link will stop working; the reply is kept in the history.`
                  : "Their personal link will stop working.",
              confirmLabel: "Delete",
              destructive: true,
            }
          : confirm?.kind === "regenerate"
            ? {
                title: `New link for ${confirm.guest.displayName}?`,
                description:
                  "The old link will show the general invitation instead of this guest's. Send them the new link. Their reply is kept.",
                confirmLabel: "Create new link",
                destructive: false,
              }
            : { title: "", description: "", confirmLabel: "", destructive: false })}
      />
    </>
  );
}
