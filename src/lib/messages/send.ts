import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type {
  InviteStatus,
  Lang,
  MessageChannel,
  MessageKind,
  RsvpStatus,
} from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { appBaseUrl, invitePath } from "@/lib/invitation/links";

import { renderTemplate } from "./render";
import {
  messageLang,
  pickTemplate,
  type TemplateSet,
  templateValues,
  type TemplateWedding,
} from "./values";

export const SEND_LIST_LIMIT = 2000;

export type SendWedding = TemplateWedding & {
  id: string;
  weddingCode: string;
  customSlug: string | null;
  scheduleChangedAt: Date | null;
};

export async function loadTemplates(weddingId: string): Promise<TemplateSet> {
  const rows = await db.messageTemplate.findMany({ where: { weddingId } });
  const set: TemplateSet = {};
  for (const r of rows) (set[r.kind] ??= {})[r.lang] = r.body;
  return set;
}

export function guestLink(w: Pick<SendWedding, "customSlug" | "weddingCode">, guestCode: string) {
  return `${appBaseUrl()}${invitePath(w.customSlug ?? w.weddingCode, guestCode)}`;
}

/** The ready-made message for one guest (Section 6.5). */
export function composeMessage(
  w: SendWedding,
  templates: TemplateSet,
  guest: { displayName: string; guestCode: string; lang: Lang | null },
  kind: MessageKind,
): { text: string; link: string; lang: Lang } {
  const lang = messageLang(w, guest.lang);
  const link = guestLink(w, guest.guestCode);
  const body = pickTemplate(templates, kind, lang, w.defaultLang);
  return {
    text: renderTemplate(body, templateValues(w, guest.displayName, link, lang)),
    link,
    lang,
  };
}

/** Which guests a tab lists. */
export const SEND_FILTERS = [
  "not_sent",
  "sent",
  "opened",
  "invited",
  "no_reply",
  "not_opened",
  "needs_update",
  "all",
] as const;
export type SendFilter = (typeof SEND_FILTERS)[number];

export function sendFilterWhere(
  w: Pick<SendWedding, "id" | "scheduleChangedAt">,
  filter: SendFilter,
): Prisma.GuestWhereInput {
  const base: Prisma.GuestWhereInput = { weddingId: w.id, deletedAt: null };
  const invited = { inviteStatus: { not: "NOT_SENT" as const } };
  switch (filter) {
    case "not_sent":
      return { ...base, inviteStatus: "NOT_SENT" };
    case "sent":
      return { ...base, inviteStatus: "SENT" };
    case "opened":
      return { ...base, inviteStatus: "OPENED" };
    case "invited":
      return { ...base, ...invited };
    case "no_reply":
      return { ...base, ...invited, rsvpStatus: "NO_REPLY" };
    case "not_opened":
      return { ...base, inviteStatus: "SENT" };
    case "needs_update":
      // Invited before the date/venue changed, and no update message since.
      return {
        ...base,
        ...invited,
        ...(w.scheduleChangedAt
          ? {
              messages: {
                none: { kind: "UPDATE", undoneAt: null, createdAt: { gte: w.scheduleChangedAt } },
              },
            }
          : {}),
      };
    default:
      return base;
  }
}

export interface SendRow {
  id: string;
  displayName: string;
  phoneE164: string | null;
  inviteStatus: InviteStatus;
  rsvpStatus: RsvpStatus;
  text: string;
  link: string;
  lang: Lang;
  /** Sends of this message kind that were not undone, newest first. */
  sends: { id: string; at: Date; channel: MessageChannel }[];
}

export async function loadSendList(
  w: SendWedding,
  kind: MessageKind,
  filter: SendFilter,
  q: string,
): Promise<{ rows: SendRow[]; total: number }> {
  const where = sendFilterWhere(w, filter);
  const search = q.trim();
  if (search) {
    const digits = search.replace(/\D/g, "").replace(/^0+/, "");
    where.AND = [
      {
        OR: [
          { displayName: { contains: search, mode: "insensitive" } },
          ...(digits.length >= 3 ? [{ phoneE164: { contains: digits } }] : []),
        ],
      },
    ];
  }
  const [templates, total, guests] = await Promise.all([
    loadTemplates(w.id),
    db.guest.count({ where }),
    db.guest.findMany({
      where,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: SEND_LIST_LIMIT,
      include: {
        messages: {
          where: { kind, undoneAt: null },
          orderBy: { createdAt: "desc" },
          select: { id: true, createdAt: true, channel: true },
        },
      },
    }),
  ]);
  return {
    total,
    rows: guests.map((g) => {
      const message = composeMessage(w, templates, g, kind);
      return {
        id: g.id,
        displayName: g.displayName,
        phoneE164: g.phoneE164,
        inviteStatus: g.inviteStatus,
        rsvpStatus: g.rsvpStatus,
        ...message,
        sends: g.messages.map((m) => ({ id: m.id, at: m.createdAt, channel: m.channel })),
      };
    }),
  };
}

/** Guests who should get an update message (date or venue changed after they were invited). */
export async function countNeedingUpdate(w: SendWedding): Promise<number> {
  if (!w.scheduleChangedAt) return 0;
  return db.guest.count({ where: sendFilterWhere(w, "needs_update") });
}

export async function loadMessageLog(weddingId: string, take = 100) {
  return db.messageLog.findMany({
    where: { weddingId },
    orderBy: { createdAt: "desc" },
    take,
    include: {
      guest: { select: { displayName: true, deletedAt: true } },
      sentByUser: { select: { name: true } },
    },
  });
}
