/**
 * The values that fill a message template (Section 6.3 i) for one guest in one language. Pure, so
 * the setup preview, Send Invites and the tests agree.
 */
import type { Lang, MessageKind } from "@/generated/prisma/enums";
import { LOCALE } from "@/lib/i18n";
import { formatInZone, formatTime } from "@/lib/time";
import { DEFAULT_TEMPLATES } from "@/lib/wedding-defaults";

import type { TemplateValues } from "./render";

export interface TemplateWedding {
  brideShortName: string;
  groomShortName: string;
  startAt: Date;
  timezone: string;
  venueName: string | null;
  hallName: string | null;
  rsvpDeadline: Date | null;
  defaultLang: Lang;
  enabledLangs: Lang[];
}

export function templateValues(
  w: TemplateWedding,
  guestName: string,
  link: string,
  lang: Lang,
): TemplateValues {
  const locale = LOCALE[lang];
  return {
    guest_name: guestName,
    bride_name: w.brideShortName,
    groom_name: w.groomShortName,
    date: formatInZone(
      w.startAt,
      w.timezone,
      { weekday: "long", day: "numeric", month: "long", year: "numeric" },
      locale,
    ),
    time: formatTime(w.startAt, w.timezone, locale),
    venue: [w.venueName, w.hallName].filter(Boolean).join(", "),
    link,
    rsvp_deadline: w.rsvpDeadline
      ? formatInZone(
          w.rsvpDeadline,
          w.timezone,
          { day: "numeric", month: "long", year: "numeric" },
          locale,
        )
      : "",
  };
}

/** The language a guest's message is written in: theirs if the wedding offers it, else the default. */
export function messageLang(
  w: Pick<TemplateWedding, "defaultLang" | "enabledLangs">,
  guestLang: Lang | null,
): Lang {
  return guestLang && w.enabledLangs.includes(guestLang) ? guestLang : w.defaultLang;
}

export type TemplateSet = Partial<Record<MessageKind, Partial<Record<Lang, string>>>>;

/** Saved template in that language → saved template in the default language → built-in default. */
export function pickTemplate(
  saved: TemplateSet,
  kind: MessageKind,
  lang: Lang,
  defaultLang: Lang,
): string {
  return (
    saved[kind]?.[lang]?.trim() ||
    saved[kind]?.[defaultLang]?.trim() ||
    DEFAULT_TEMPLATES[kind][lang]
  );
}
