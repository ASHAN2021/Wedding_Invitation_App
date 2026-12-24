import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { InviteStatus, Lang, RsvpStatus, Side } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import type { GuestListParams, GuestSort } from "@/lib/validation/guests";

export const GUEST_PAGE_SIZE = 50;
/** Group filter value for guests without a group. */
export const NO_GROUP = "__none";

export interface GuestRow {
  id: string;
  guestCode: string;
  displayName: string;
  phoneE164: string | null;
  side: Side;
  groupName: string | null;
  maxSeats: number;
  lang: Lang | null;
  notes: string | null;
  source: "ADMIN" | "IMPORT" | "PUBLIC";
  inviteStatus: InviteStatus;
  rsvpStatus: RsvpStatus;
  /** People coming (attending or maybe), else null. */
  coming: number | null;
  updatedAt: string;
}

export function guestOrderBy(
  sort: GuestSort,
  dir: "asc" | "desc",
): Prisma.GuestOrderByWithRelationInput[] {
  const nullsLast = { sort: dir, nulls: "last" } as const;
  const by: Record<GuestSort, Prisma.GuestOrderByWithRelationInput> = {
    name: { displayName: dir },
    phone: { phoneE164: nullsLast },
    side: { side: dir },
    group: { groupName: nullsLast },
    seats: { maxSeats: dir },
    lang: { lang: nullsLast },
    invite: { inviteStatus: dir },
    rsvp: { rsvpStatus: dir },
    coming: { rsvp: { peopleCount: dir } },
    created: { createdAt: dir },
    // Guests without a reply last, whichever the direction.
    replied: { repliedAt: { sort: dir, nulls: "last" } },
  };
  return [by[sort], { createdAt: "asc" }, { id: "asc" }];
}

/**
 * Viewers may read the list but not phone numbers (Section 12: contact details are for Wedding
 * Admins). With `contact: false` numbers are left out of rows, search and sorting.
 */
export interface ContactAccess {
  contact: boolean;
}

export function guestWhere(
  weddingId: string,
  p: Partial<GuestListParams>,
  access: ContactAccess = { contact: true },
): Prisma.GuestWhereInput {
  const where: Prisma.GuestWhereInput = { weddingId, deletedAt: null };
  if (p.side) where.side = p.side;
  if (p.invite) where.inviteStatus = p.invite;
  if (p.rsvp) where.rsvpStatus = p.rsvp;
  if (p.group) where.groupName = p.group === NO_GROUP ? null : p.group;
  const q = p.q?.trim();
  if (q) {
    // "0771…" and "+94 77…" should both find +94771…: compare digits without leading zeros.
    const digits = q.replace(/\D/g, "").replace(/^0+/, "");
    where.OR = [
      { displayName: { contains: q, mode: "insensitive" } },
      { groupName: { contains: q, mode: "insensitive" } },
      ...(access.contact && digits.length >= 3 ? [{ phoneE164: { contains: digits } }] : []),
    ];
  }
  return where;
}

export async function listGuests(
  weddingId: string,
  params: GuestListParams,
  access: ContactAccess = { contact: true },
) {
  const where = guestWhere(weddingId, params, access);
  const sort = !access.contact && params.sort === "phone" ? "created" : params.sort;
  const [total, filtered, groups] = await Promise.all([
    db.guest.count({ where: { weddingId, deletedAt: null } }),
    db.guest.count({ where }),
    db.guest.findMany({
      where: { weddingId, deletedAt: null, groupName: { not: null } },
      distinct: ["groupName"],
      select: { groupName: true },
      orderBy: { groupName: "asc" },
    }),
  ]);
  const pageCount = Math.max(1, Math.ceil(filtered / GUEST_PAGE_SIZE));
  const page = Math.min(params.page, pageCount);
  const guests = await db.guest.findMany({
    where,
    orderBy: guestOrderBy(sort, params.dir),
    skip: (page - 1) * GUEST_PAGE_SIZE,
    take: GUEST_PAGE_SIZE,
    include: { rsvp: { select: { status: true, peopleCount: true } } },
  });

  const rows: GuestRow[] = guests.map((g) => ({
    id: g.id,
    guestCode: g.guestCode,
    displayName: g.displayName,
    phoneE164: access.contact ? g.phoneE164 : null,
    side: g.side,
    groupName: g.groupName,
    maxSeats: g.maxSeats,
    lang: g.lang,
    notes: g.notes,
    source: g.source,
    inviteStatus: g.inviteStatus,
    rsvpStatus: g.rsvpStatus,
    coming:
      g.rsvp && (g.rsvp.status === "ATTENDING" || g.rsvp.status === "MAYBE")
        ? g.rsvp.peopleCount
        : null,
    updatedAt: g.updatedAt.toISOString(),
  }));

  return {
    rows,
    total,
    filtered,
    page,
    pageCount,
    groups: groups.map((g) => g.groupName).filter((g): g is string => Boolean(g)),
  };
}
