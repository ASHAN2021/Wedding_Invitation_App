import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { InvitationView } from "@/components/invitation/invitation-view";
import { InviteLoader } from "@/components/invitation/loader";
import { InviteStatusPage } from "@/components/invitation/status-page";
import { LOCALE, translate } from "@/lib/i18n";
import { getInviteGuest, getInviteWedding } from "@/lib/invitation/data";
import { formatInZone } from "@/lib/time";
import { coupleName } from "@/lib/wedding-format";

const NOINDEX = { index: false, follow: false } as const;

export async function generateMetadata({
  params,
}: PageProps<"/i/[weddingCode]">): Promise<Metadata> {
  const { weddingCode } = await params;
  const w = await getInviteWedding(weddingCode);
  if (!w || w.status === "DRAFT") {
    return { title: { absolute: "Wedding invitation" }, robots: NOINDEX };
  }
  const lang = w.defaultLang;
  const title = translate(lang, "og.title", { couple: coupleName(w) });
  const date = formatInZone(
    w.startAt,
    w.timezone,
    { weekday: "long", day: "numeric", month: "long", year: "numeric" },
    LOCALE[lang],
  );
  const description = [date, w.venueName].filter(Boolean).join(" · ");
  return {
    title: { absolute: title },
    description,
    robots: NOINDEX,
    openGraph: { type: "website", title, description, locale: LOCALE[lang].replace("-", "_") },
    twitter: { card: "summary_large_image", title, description },
  };
}

/**
 * Guest invitation: /i/<weddingCode or custom link>?g=<guestCode> (Section 5). The loader is the
 * static shell; the wedding (cached) and guest (per request) stream in behind it.
 */
export default function Page(props: PageProps<"/i/[weddingCode]">) {
  return (
    <Suspense fallback={<InviteLoader />}>
      <Invitation {...props} />
    </Suspense>
  );
}

async function Invitation({ params, searchParams }: PageProps<"/i/[weddingCode]">) {
  const { weddingCode } = await params;
  const wedding = await getInviteWedding(weddingCode);
  if (!wedding) notFound();
  if (wedding.status === "DRAFT") {
    return (
      <InviteStatusPage
        titleKey="unavailable.title"
        bodyKey="unavailable.body"
        langs={wedding.langs}
        themeKey={wedding.themeKey}
      />
    );
  }
  const { g } = await searchParams;
  // An unknown, malformed or regenerated code shows the generic invitation (Section 5).
  const guest = await getInviteGuest(wedding.id, typeof g === "string" ? g : null);
  await io(); // per-request render: the RSVP deadline is checked against the current time
  return <InvitationView wedding={wedding} guest={guest} mode="live" now={new Date()} />;
}
