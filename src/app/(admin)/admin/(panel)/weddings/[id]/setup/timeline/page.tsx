import type { Metadata } from "next";

import { TimelineEditor } from "@/components/admin/setup/timeline-editor";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import type { EventIcon } from "@/lib/events";
import { formatDate, formatTime, utcToZonedParts } from "@/lib/time";
import { localizedFromJson } from "@/lib/weddings/setup-queries";

export const metadata: Metadata = { title: "Event timeline · Setup" };

export default async function Page({ params }: PageProps<"/admin/weddings/[id]/setup/timeline">) {
  const { id } = await params;
  const { wedding } = await requireWeddingPage(id, "edit");
  const events = await db.event.findMany({
    where: { weddingId: id },
    orderBy: [{ sortOrder: "asc" }, { startAt: "asc" }],
  });
  const tz = wedding.timezone;

  const rows = events.map((e) => {
    const start = utcToZonedParts(e.startAt, tz);
    return {
      id: e.id,
      startAt: e.startAt.toISOString(),
      when: `${formatDate(e.startAt, tz)} · ${formatTime(e.startAt, tz)}${e.endAt ? ` – ${formatTime(e.endAt, tz)}` : ""}`,
      values: {
        titles: localizedFromJson(e.titles),
        descriptions: localizedFromJson(e.descriptions),
        date: start.date,
        startTime: start.time,
        endTime: e.endAt ? utcToZonedParts(e.endAt, tz).time : "",
        place: e.place ?? "",
        icon: e.icon as EventIcon,
        isPoruwa: e.isPoruwa,
      },
    };
  });

  return (
    <TimelineEditor
      key={events.map((e) => `${e.id}:${e.updatedAt.getTime()}:${e.sortOrder}`).join("|")}
      weddingId={id}
      events={rows}
      langs={wedding.enabledLangs}
      defaultLang={wedding.defaultLang}
      weddingDate={utcToZonedParts(wedding.startAt, tz).date}
      venueName={wedding.venueName ?? ""}
    />
  );
}
