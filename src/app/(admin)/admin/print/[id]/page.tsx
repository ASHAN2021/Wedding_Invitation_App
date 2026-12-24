import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/admin/page-skeleton";
import { PrintButton } from "@/components/admin/rsvps/print-button";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { SIDE_LABEL } from "@/lib/guests/labels";
import { loadRsvpLabels } from "@/lib/rsvp/admin";
import { formatDateTime } from "@/lib/time";
import { coupleName } from "@/lib/wedding-format";

export const metadata: Metadata = { title: "Attendee list" };

/**
 * Print-friendly attendee list for the hotel and seating (Section 6.6): name, side, group,
 * headcount (and meal when asked), grouped by side. `?maybe=1` adds the "maybe" replies.
 * Outside the admin shell so it prints clean.
 */
export default function Page(props: PageProps<"/admin/print/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AttendeeList {...props} />
    </Suspense>
  );
}

async function AttendeeList({ params, searchParams }: PageProps<"/admin/print/[id]">) {
  const { id } = await params;
  const { wedding } = await requireWeddingPage(id, "export");
  const withMaybe = (await searchParams).maybe === "1";

  const [guests, labels] = await Promise.all([
    db.guest.findMany({
      where: {
        weddingId: id,
        deletedAt: null,
        rsvpStatus: { in: withMaybe ? ["ATTENDING", "MAYBE"] : ["ATTENDING"] },
      },
      orderBy: [
        { side: "asc" },
        { groupName: { sort: "asc", nulls: "last" } },
        { displayName: "asc" },
      ],
      select: {
        id: true,
        displayName: true,
        side: true,
        groupName: true,
        rsvpStatus: true,
        rsvp: { select: { peopleCount: true, mealChoice: true, dietaryNotes: true } },
      },
    }),
    loadRsvpLabels(wedding),
  ]);
  await io();
  const printedAt = formatDateTime(new Date(), wedding.timezone);
  const meal = (key: string | null | undefined) =>
    key ? (labels.meals.find((m) => m.key === key)?.label ?? key) : "";
  const showMeal = labels.meals.length > 0;
  const people = (g: (typeof guests)[number]) => g.rsvp?.peopleCount ?? 0;

  const sides = (["BRIDE", "GROOM", "BOTH"] as const)
    .map((side) => ({ side, rows: guests.filter((g) => g.side === side) }))
    .filter((s) => s.rows.length > 0);
  const total = guests.reduce((sum, g) => sum + people(g), 0);
  const venue = [wedding.venueName, wedding.hallName].filter(Boolean).join(", ");
  const toggle = `/admin/print/${id}${withMaybe ? "" : "?maybe=1"}`;

  return (
    <div className="min-h-dvh bg-white text-black">
      <main className="mx-auto grid max-w-4xl gap-6 bg-white p-6 text-black print:max-w-none print:p-0 [&_*]:border-neutral-300">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link href={`/admin/weddings/${id}/rsvps`} className="text-sm text-neutral-600 underline">
            ← Back to the RSVP dashboard
          </Link>
          <div className="flex items-center gap-3">
            <Link href={toggle} className="text-sm text-neutral-600 underline">
              {withMaybe ? "Attending only" : "Include “maybe” replies"}
            </Link>
            <PrintButton />
          </div>
        </div>

        <header className="grid gap-1">
          <h1 className="text-2xl font-semibold">{coupleName(wedding)} — attendee list</h1>
          <p className="text-sm text-neutral-600">
            {formatDateTime(wedding.startAt, wedding.timezone)}
            {venue ? ` · ${venue}` : ""}
          </p>
          <p className="text-sm">
            <strong>{total}</strong> {total === 1 ? "person" : "people"} on{" "}
            <strong>{guests.length}</strong> {guests.length === 1 ? "reply" : "replies"}
            {withMaybe ? " (attending and maybe)" : " (attending)"} · printed {printedAt}
          </p>
        </header>

        {guests.length === 0 ? (
          <p className="text-sm text-neutral-600">No one has said they are coming yet.</p>
        ) : (
          sides.map(({ side, rows }) => {
            const subtotal = rows.reduce((sum, g) => sum + people(g), 0);
            return (
              <section key={side} className="grid break-inside-avoid-page gap-2">
                <h2 className="text-lg font-semibold">
                  {SIDE_LABEL[side]} side · {subtotal} {subtotal === 1 ? "person" : "people"}
                </h2>
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 text-left">
                      <th scope="col" className="w-8 py-1.5 pr-2 font-medium">
                        #
                      </th>
                      <th scope="col" className="py-1.5 pr-2 font-medium">
                        Name
                      </th>
                      <th scope="col" className="py-1.5 pr-2 font-medium">
                        Group
                      </th>
                      <th scope="col" className="w-16 py-1.5 pr-2 text-right font-medium">
                        People
                      </th>
                      {showMeal ? (
                        <th scope="col" className="py-1.5 pr-2 font-medium">
                          Meal
                        </th>
                      ) : null}
                      <th scope="col" className="w-10 py-1.5 font-medium">
                        <span className="sr-only">Arrived</span>✓
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((g, i) => (
                      <tr key={g.id} className="break-inside-avoid border-b">
                        <td className="py-1.5 pr-2 text-neutral-500 tabular-nums">{i + 1}</td>
                        <td className="py-1.5 pr-2">
                          {g.displayName}
                          {g.rsvpStatus === "MAYBE" ? (
                            <span className="ml-1 text-xs text-neutral-500">(maybe)</span>
                          ) : null}
                          {g.rsvp?.dietaryNotes ? (
                            <span className="block text-xs text-neutral-600">
                              Dietary: {g.rsvp.dietaryNotes}
                            </span>
                          ) : null}
                        </td>
                        <td className="py-1.5 pr-2">{g.groupName ?? ""}</td>
                        <td className="py-1.5 pr-2 text-right tabular-nums">{people(g)}</td>
                        {showMeal ? (
                          <td className="py-1.5 pr-2">{meal(g.rsvp?.mealChoice)}</td>
                        ) : null}
                        <td className="py-1.5">
                          <span className="inline-block size-4 border" aria-hidden />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            );
          })
        )}
      </main>
    </div>
  );
}
