import "server-only";

import { listAccessibleWeddings, type SessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

/** Home page cards: accessible weddings with guest and reply counts (one grouped query). */
export async function listWeddingCards(user: SessionUser) {
  const weddings = await listAccessibleWeddings(user);
  const counts = await db.guest.groupBy({
    by: ["weddingId", "rsvpStatus"],
    where: { weddingId: { in: weddings.map((w) => w.id) }, deletedAt: null },
    _count: { _all: true },
  });
  return weddings.map((w) => {
    const rows = counts.filter((c) => c.weddingId === w.id);
    const guests = rows.reduce((sum, r) => sum + r._count._all, 0);
    const replied = rows
      .filter((r) => r.rsvpStatus !== "NO_REPLY")
      .reduce((sum, r) => sum + r._count._all, 0);
    return { ...w, guests, replied };
  });
}

export type WeddingCardData = Awaited<ReturnType<typeof listWeddingCards>>[number];
