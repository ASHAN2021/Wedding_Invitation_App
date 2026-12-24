import { ChevronLeft, ChevronRight, History } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/admin/empty-state";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import type { Prisma } from "@/generated/prisma/client";
import { ACTIVITY_FILTERS, type ActivityFilter, describeActivity } from "@/lib/activity-labels";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatInZone } from "@/lib/time";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Activity" };

const PAGE_SIZE = 50;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Who did what and when, newest first (Section 6.9). */
export default async function ActivityPage({
  params,
  searchParams,
}: PageProps<"/admin/weddings/[id]/activity">) {
  const { id } = await params;
  const { wedding } = await requireWeddingPage(id, "view");
  const raw = await searchParams;
  const filterKey = first(raw.show);
  const filter: ActivityFilter =
    filterKey && filterKey in ACTIVITY_FILTERS ? (filterKey as ActivityFilter) : "all";
  const requested = Math.max(1, Math.min(10_000, Number(first(raw.page)) || 1));

  const prefixes: readonly string[] = ACTIVITY_FILTERS[filter].prefixes;
  const where: Prisma.ActivityLogWhereInput = {
    weddingId: id,
    ...(prefixes.length > 0 ? { OR: prefixes.map((p) => ({ action: { startsWith: p } })) } : {}),
  };
  const total = await db.activityLog.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requested, pageCount);
  const entries = await db.activityLog.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: { user: { select: { name: true } } },
  });

  // Names of the guests the entries are about (deleted guests too: the log keeps history).
  const guestIdOf = (e: (typeof entries)[number]) => {
    const meta = e.meta && typeof e.meta === "object" ? (e.meta as { guestId?: unknown }) : {};
    if (typeof meta.guestId === "string") return meta.guestId;
    return e.entityType === "Guest" ? e.entityId : null;
  };
  const guestIds = [...new Set(entries.map(guestIdOf).filter((g): g is string => Boolean(g)))];
  const guests = guestIds.length
    ? await db.guest.findMany({
        where: { id: { in: guestIds }, weddingId: id },
        select: { id: true, displayName: true, deletedAt: true },
      })
    : [];
  const guestName = new Map(
    guests.map((g) => [g.id, g.deletedAt ? `${g.displayName} (deleted)` : g.displayName]),
  );

  const href = (patch: { show?: string; page?: number }) => {
    const q = new URLSearchParams();
    const show = patch.show ?? filter;
    if (show !== "all") q.set("show", show);
    const p = patch.page ?? 1;
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return `/admin/weddings/${id}/activity${s ? `?${s}` : ""}`;
  };

  return (
    <div className="grid gap-4">
      <PageHeader title="Activity" description="Who changed what, newest first." />
      <nav aria-label="Show" className="flex flex-wrap gap-1">
        {(Object.keys(ACTIVITY_FILTERS) as ActivityFilter[]).map((key) => (
          <Button key={key} size="sm" variant={key === filter ? "secondary" : "ghost"} asChild>
            <Link href={href({ show: key })} aria-current={key === filter ? "page" : undefined}>
              {ACTIVITY_FILTERS[key].label}
            </Link>
          </Button>
        ))}
      </nav>

      {entries.length === 0 ? (
        <EmptyState
          icon={History}
          title="Nothing here yet"
          description="Changes to the wedding, guests, messages and replies are listed here."
        />
      ) : (
        <ol className="divide-y rounded-lg border">
          {entries.map((e) => {
            const gid = guestIdOf(e);
            const text = describeActivity(
              e.action,
              e.meta,
              gid ? (guestName.get(gid) ?? null) : null,
              Boolean(e.userId),
            );
            const actor =
              e.user?.name ??
              (e.userId ? "A removed user" : e.action.startsWith("rsvp.") ? "Guest" : "System");
            return (
              <li
                key={e.id}
                data-testid="activity-entry"
                className="flex flex-col gap-0.5 px-4 py-2.5 text-sm sm:flex-row sm:items-baseline sm:gap-4"
              >
                <time
                  dateTime={e.createdAt.toISOString()}
                  className="shrink-0 text-xs text-muted-foreground tabular-nums sm:w-36"
                >
                  {formatInZone(e.createdAt, wedding.timezone, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
                <p className="flex-1">{text}</p>
                <p
                  className={cn(
                    "shrink-0 text-xs",
                    e.userId ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {actor}
                </p>
              </li>
            );
          })}
        </ol>
      )}

      {pageCount > 1 ? (
        <nav
          aria-label="Activity pages"
          className="flex items-center justify-between text-sm text-muted-foreground"
        >
          <span>
            Page {page} of {pageCount}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" asChild>
              {page > 1 ? (
                <Link href={href({ page: page - 1 })}>
                  <ChevronLeft aria-hidden /> Newer
                </Link>
              ) : (
                <span aria-disabled className="pointer-events-none opacity-50">
                  <ChevronLeft aria-hidden /> Newer
                </span>
              )}
            </Button>
            <Button variant="outline" size="sm" asChild>
              {page < pageCount ? (
                <Link href={href({ page: page + 1 })}>
                  Older <ChevronRight aria-hidden />
                </Link>
              ) : (
                <span aria-disabled className="pointer-events-none opacity-50">
                  Older <ChevronRight aria-hidden />
                </span>
              )}
            </Button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
