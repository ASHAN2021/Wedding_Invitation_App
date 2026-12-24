import type { Lang } from "@/generated/prisma/enums";
import { buildIcs, type CalendarEvent, eventEnd, icsFileName } from "@/lib/calendar";
import { pick, translate } from "@/lib/i18n";
import { getInviteGuest, getInviteWedding } from "@/lib/invitation/data";
import { appBaseUrl, invitePath } from "@/lib/invitation/links";
import { coupleName } from "@/lib/wedding-format";

/**
 * GET /api/calendar/<weddingCode>?g=<guestCode>&lang=EN&all=1 → an iCalendar file (Section 7.5)
 * with the wedding, and with `all=1` every timeline event too. A valid guest code puts the
 * guest's personal link in the description.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/calendar/[weddingCode]">) {
  const { weddingCode } = await ctx.params;
  const wedding = await getInviteWedding(weddingCode);
  if (!wedding || wedding.status === "DRAFT") {
    return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  }

  const url = new URL(request.url);
  const langParam = url.searchParams.get("lang");
  const lang: Lang = wedding.langs.includes(langParam as Lang)
    ? (langParam as Lang)
    : wedding.defaultLang;
  const guest = await getInviteGuest(wedding.id, url.searchParams.get("g"));
  const inviteUrl = `${appBaseUrl()}${invitePath(wedding.path, guest?.code)}`;
  const couple = coupleName(wedding);
  const location = [wedding.venueName, wedding.hallName, wedding.address]
    .filter(Boolean)
    .join(", ");
  const geo =
    wedding.latitude != null && wedding.longitude != null
      ? { lat: wedding.latitude, lng: wedding.longitude }
      : null;
  const host = new URL(appBaseUrl()).hostname;

  const events: CalendarEvent[] = [
    {
      uid: `wedding-${wedding.id}@${host}`,
      title: translate(lang, "calendar.eventTitle", { couple }),
      start: wedding.startAt,
      end: eventEnd(wedding.startAt, wedding.endAt),
      description: [
        translate(lang, "calendar.details"),
        translate(lang, "calendar.invitation", { link: inviteUrl }),
      ].join("\n\n"),
      location,
      geo,
      url: inviteUrl,
    },
  ];

  if (url.searchParams.get("all") === "1") {
    for (const e of wedding.events) {
      events.push({
        uid: `event-${e.id}@${host}`,
        title: `${pick(e.title, lang)} · ${couple}`,
        start: e.startAt,
        end: eventEnd(e.startAt, e.endAt, 1),
        description: pick(e.description, lang) || undefined,
        location: e.place ?? location,
        geo: e.place ? null : geo,
        url: inviteUrl,
      });
    }
  }

  return new Response(buildIcs(events), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      // Inline lets iPhones offer "Add to Calendar" directly; other systems download the file.
      "Content-Disposition": `inline; filename="${icsFileName(couple)}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
