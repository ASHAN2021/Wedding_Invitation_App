import type { Metadata } from "next";

import { RsvpForm } from "@/components/admin/setup/rsvp-form";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDateTime, utcToZonedParts } from "@/lib/time";
import { lastSavedLabel, localizedFromJson } from "@/lib/weddings/setup-queries";

export const metadata: Metadata = { title: "RSVP settings · Setup" };

/** [{ key, labels }] from a JSON column, ignoring malformed entries. */
function choices(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((o) =>
    o && typeof o === "object" && typeof (o as { key?: unknown }).key === "string"
      ? [
          {
            key: (o as { key: string }).key,
            labels: localizedFromJson((o as { labels?: unknown }).labels),
          },
        ]
      : [],
  );
}

export default async function Page({ params }: PageProps<"/admin/weddings/[id]/setup/rsvp">) {
  const { id } = await params;
  const { wedding } = await requireWeddingPage(id, "edit");
  const [questions, updatedLabel] = await Promise.all([
    db.rsvpQuestion.findMany({ where: { weddingId: id }, orderBy: { sortOrder: "asc" } }),
    lastSavedLabel(wedding),
  ]);
  const deadline = wedding.rsvpDeadline
    ? utcToZonedParts(wedding.rsvpDeadline, wedding.timezone)
    : null;

  return (
    <RsvpForm
      weddingId={id}
      updatedAt={wedding.updatedAt.toISOString()}
      updatedLabel={updatedLabel}
      langs={wedding.enabledLangs}
      defaultLang={wedding.defaultLang}
      weddingStart={formatDateTime(wedding.startAt, wedding.timezone)}
      defaults={{
        deadlineDate: deadline?.date ?? "",
        deadlineTime: deadline?.time ?? "",
        allowMaybe: wedding.allowMaybe,
        defaultMaxSeats: wedding.defaultMaxSeats,
        askWishes: wedding.askWishes,
        askMeal: wedding.askMeal,
        mealOptions: choices(wedding.mealOptions),
        askDietary: wedding.askDietary,
        allowPublicRsvp: wedding.allowPublicRsvp,
        showWishesWall: wedding.showWishesWall,
        questions: questions.map((q) => ({
          id: q.id,
          type: q.type,
          required: q.required,
          labels: localizedFromJson(q.labels),
          options: choices(q.options),
        })),
      }}
    />
  );
}
