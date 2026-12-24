import type { Metadata } from "next";

import { VenueForm } from "@/components/admin/setup/venue-form";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { utcToZonedParts } from "@/lib/time";
import { lastSavedLabel } from "@/lib/weddings/setup-queries";

export const metadata: Metadata = { title: "Date & venue · Setup" };

export default async function Page({ params }: PageProps<"/admin/weddings/[id]/setup/venue">) {
  const { id } = await params;
  const { wedding } = await requireWeddingPage(id, "edit");
  const [updatedLabel, eventCount] = await Promise.all([
    lastSavedLabel(wedding),
    db.event.count({ where: { weddingId: id } }),
  ]);
  const start = utcToZonedParts(wedding.startAt, wedding.timezone);
  const end = wedding.endAt ? utcToZonedParts(wedding.endAt, wedding.timezone) : null;

  return (
    <VenueForm
      weddingId={id}
      updatedAt={wedding.updatedAt.toISOString()}
      updatedLabel={updatedLabel}
      eventCount={eventCount}
      defaults={{
        date: start.date,
        startTime: start.time,
        endTime: end?.time ?? "",
        venueName: wedding.venueName ?? "",
        hallName: wedding.hallName ?? "",
        address: wedding.address ?? "",
        mapsUrl: wedding.mapsUrl ?? "",
        latitude: wedding.latitude?.toString() ?? "",
        longitude: wedding.longitude?.toString() ?? "",
        dressCode: wedding.dressCode ?? "",
        shiftEvents: true,
      }}
    />
  );
}
