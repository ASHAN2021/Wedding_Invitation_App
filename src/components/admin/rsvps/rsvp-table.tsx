"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { RsvpBadge } from "@/components/admin/guests/guest-badges";
import { guestListHref, type ListQuery } from "@/components/admin/guests/list-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SIDE_LABEL } from "@/lib/guests/labels";
import { formatPhone } from "@/lib/phone";
import type { RsvpRow } from "@/lib/rsvp/admin";
import { answerText, type RsvpLabels } from "@/lib/rsvp/answers";

import { EditRsvpDialog } from "./edit-rsvp-dialog";

export type RsvpTableRow = RsvpRow & { repliedText: string; updatedText: string };

export function RsvpTable({
  weddingId,
  pathname,
  query,
  rows,
  canEdit,
  labels,
  askDietary,
  allowMaybe,
}: {
  weddingId: string;
  pathname: string;
  query: ListQuery;
  /** Dates come formatted from the server (same text on both sides of hydration). */
  rows: RsvpTableRow[];
  canEdit: boolean;
  labels: RsvpLabels;
  askDietary: boolean;
  allowMaybe: boolean;
}) {
  const [editing, setEditing] = useState<RsvpRow | null>(null);
  const mealLabel = (key: string | null) =>
    key ? (labels.meals.find((m) => m.key === key)?.label ?? key) : null;
  const answers = (r: RsvpTableRow) =>
    labels.questions
      .map((q) => ({ q: q.label, a: answerText(q, r.answers[q.id]) }))
      .filter((x) => x.a);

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

  const coming = (r: RsvpTableRow) =>
    r.rsvpStatus === "ATTENDING" || r.rsvpStatus === "MAYBE" ? (
      <span className="inline-flex items-center gap-1 tabular-nums">
        {r.peopleCount} / {r.maxSeats}
        {r.peopleCount > r.maxSeats ? (
          <TriangleAlert
            className="size-3.5 text-amber-600"
            aria-label="More than the seats offered"
          />
        ) : null}
      </span>
    ) : (
      <span className="text-muted-foreground tabular-nums">– / {r.maxSeats}</span>
    );

  const editButton = (r: RsvpTableRow) =>
    canEdit ? (
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setEditing(r)}
        aria-label={`Edit reply for ${r.displayName}`}
      >
        <Pencil aria-hidden /> Edit
      </Button>
    ) : null;

  const byAdmin = (r: RsvpTableRow) =>
    r.changedBy === "ADMIN" ? (
      <Badge variant="outline" className="ml-1 font-normal">
        by admin
      </Badge>
    ) : null;

  return (
    <>
      {/* Desktop: table */}
      <div className="hidden overflow-x-auto rounded-lg border md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              {sortHeader("name", "Guest")}
              {sortHeader("side", "Side")}
              {sortHeader("group", "Group")}
              {sortHeader("rsvp", "Reply")}
              {sortHeader("coming", "Coming")}
              {labels.meals.length > 0 ? (
                <th scope="col" className="px-3 py-2 text-left font-medium">
                  Meal
                </th>
              ) : null}
              <th scope="col" className="px-3 py-2 text-left font-medium">
                Wishes &amp; answers
              </th>
              {sortHeader("replied", "Replied")}
              <th scope="col" className="px-3 py-2 text-left font-medium">
                Last change
              </th>
              {canEdit ? (
                <th scope="col" className="px-3 py-2">
                  <span className="sr-only">Actions</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const list = answers(r);
              return (
                <tr key={r.id} className="border-t align-top" data-testid="rsvp-row">
                  <td className="px-3 py-2">
                    <p className="font-medium">{r.displayName}</p>
                    {r.phoneE164 ? (
                      <p className="text-xs text-muted-foreground">{formatPhone(r.phoneE164)}</p>
                    ) : null}
                  </td>
                  <td className="px-3 py-2">{SIDE_LABEL[r.side]}</td>
                  <td className="px-3 py-2">{r.groupName ?? "—"}</td>
                  <td className="px-3 py-2">
                    <RsvpBadge status={r.rsvpStatus} />
                  </td>
                  <td className="px-3 py-2">{coming(r)}</td>
                  {labels.meals.length > 0 ? (
                    <td className="px-3 py-2">{mealLabel(r.mealChoice) ?? "—"}</td>
                  ) : null}
                  <td className="max-w-xs min-w-48 px-3 py-2">
                    {r.wishesMessage ? (
                      <p className="line-clamp-3 italic" title={r.wishesMessage}>
                        “{r.wishesMessage}”
                      </p>
                    ) : null}
                    {r.dietaryNotes ? (
                      <p className="text-xs">
                        <span className="text-muted-foreground">Dietary:</span> {r.dietaryNotes}
                      </p>
                    ) : null}
                    {list.map((x) => (
                      <p key={x.q} className="text-xs">
                        <span className="text-muted-foreground">{x.q}:</span> {x.a}
                      </p>
                    ))}
                    {!r.wishesMessage && !r.dietaryNotes && list.length === 0 ? "—" : null}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.repliedText}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {r.repliedAt || r.changedBy ? (
                      <>
                        {r.updatedText}
                        {byAdmin(r)}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  {canEdit ? <td className="px-3 py-1 text-right">{editButton(r)}</td> : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Phones: cards */}
      <ul className="grid gap-2 md:hidden">
        {rows.map((r) => {
          const list = answers(r);
          return (
            <li
              key={r.id}
              className="grid gap-2 rounded-lg border p-3 text-sm"
              data-testid="rsvp-card"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{r.displayName}</p>
                  <p className="text-xs text-muted-foreground">
                    {SIDE_LABEL[r.side]}
                    {r.groupName ? ` · ${r.groupName}` : ""}
                  </p>
                </div>
                <RsvpBadge status={r.rsvpStatus} />
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                <dt className="text-muted-foreground">Coming</dt>
                <dd>{coming(r)}</dd>
                {mealLabel(r.mealChoice) ? (
                  <>
                    <dt className="text-muted-foreground">Meal</dt>
                    <dd>{mealLabel(r.mealChoice)}</dd>
                  </>
                ) : null}
                {r.dietaryNotes ? (
                  <>
                    <dt className="text-muted-foreground">Dietary</dt>
                    <dd>{r.dietaryNotes}</dd>
                  </>
                ) : null}
                {list.map((x) => (
                  <div key={x.q} className="contents">
                    <dt className="text-muted-foreground">{x.q}</dt>
                    <dd>{x.a}</dd>
                  </div>
                ))}
                <dt className="text-muted-foreground">Replied</dt>
                <dd>
                  {r.repliedText}
                  {byAdmin(r)}
                </dd>
              </dl>
              {r.wishesMessage ? <p className="italic">“{r.wishesMessage}”</p> : null}
              {canEdit ? <div className="-mb-1 justify-self-end">{editButton(r)}</div> : null}
            </li>
          );
        })}
      </ul>

      {canEdit ? (
        <EditRsvpDialog
          weddingId={weddingId}
          guest={editing}
          meals={labels.meals}
          askDietary={askDietary}
          allowMaybe={allowMaybe}
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
        />
      ) : null}
    </>
  );
}
