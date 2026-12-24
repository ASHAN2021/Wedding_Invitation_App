import "server-only";

import type {
  ChangedBy,
  InviteStatus,
  Lang,
  QuestionType,
  RsvpStatus,
  Side,
} from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import {
  type ContactAccess,
  GUEST_PAGE_SIZE,
  guestOrderBy,
  guestWhere,
} from "@/lib/guests/queries";
import { pick } from "@/lib/i18n";
import { resolveLocalizedJson } from "@/lib/invitation/resolve";
import type { GuestListParams } from "@/lib/validation/guests";
import { LANGS } from "@/lib/wedding-defaults";

import type { Option, QuestionInfo, RsvpLabels } from "./answers";
import type { DashGuest } from "./dashboard";

export type { Option, QuestionInfo, RsvpLabels };

export function adminLabel(json: unknown, lang: Lang): string {
  const langs = [lang, ...LANGS.filter((l) => l !== lang)];
  return pick(resolveLocalizedJson(json, langs, lang), lang);
}

function options(value: unknown, lang: Lang): Option[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((o) => {
    const item = o && typeof o === "object" ? (o as { key?: unknown; labels?: unknown }) : null;
    if (!item || typeof item.key !== "string") return [];
    return [{ key: item.key, label: adminLabel(item.labels, lang) || item.key }];
  });
}

/** Meal options and custom questions with readable labels (for the dashboard and exports). */
export async function loadRsvpLabels(w: {
  id: string;
  defaultLang: Lang;
  mealOptions: unknown;
}): Promise<RsvpLabels> {
  const questions = await db.rsvpQuestion.findMany({
    where: { weddingId: w.id },
    orderBy: { sortOrder: "asc" },
  });
  return {
    meals: options(w.mealOptions, w.defaultLang),
    questions: questions.map((q) => {
      const opts = q.type === "SINGLE_CHOICE" ? options(q.options, w.defaultLang) : [];
      return {
        id: q.id,
        type: q.type as QuestionType,
        label: adminLabel(q.labels, w.defaultLang) || "Question",
        options: opts,
        optionKeys: opts.map((o) => o.key),
      };
    }),
  };
}

const asAnswers = (json: unknown): Record<string, unknown> =>
  json && typeof json === "object" && !Array.isArray(json) ? (json as Record<string, unknown>) : {};

/** Every guest of the wedding, reduced to what the summary needs. */
export async function loadDashGuests(weddingId: string): Promise<DashGuest[]> {
  const guests = await db.guest.findMany({
    where: { weddingId, deletedAt: null },
    select: {
      side: true,
      groupName: true,
      maxSeats: true,
      inviteStatus: true,
      rsvpStatus: true,
      rsvp: { select: { peopleCount: true, mealChoice: true, answers: true, submittedAt: true } },
    },
  });
  return guests.map((g) => ({
    side: g.side,
    groupName: g.groupName,
    maxSeats: g.maxSeats,
    inviteStatus: g.inviteStatus,
    rsvpStatus: g.rsvpStatus,
    peopleCount: g.rsvpStatus === "NO_REPLY" ? 0 : (g.rsvp?.peopleCount ?? 0),
    mealChoice: g.rsvp?.mealChoice ?? null,
    answers: g.rsvp ? asAnswers(g.rsvp.answers) : null,
    repliedAt: g.rsvpStatus === "NO_REPLY" ? null : (g.rsvp?.submittedAt ?? null),
  }));
}

export interface RsvpRow {
  id: string;
  displayName: string;
  phoneE164: string | null;
  side: Side;
  groupName: string | null;
  maxSeats: number;
  inviteStatus: InviteStatus;
  rsvpStatus: RsvpStatus;
  peopleCount: number;
  mealChoice: string | null;
  dietaryNotes: string | null;
  wishesMessage: string | null;
  answers: Record<string, unknown>;
  repliedAt: string | null;
  /** The reply's last change (for the edit conflict check); null without a reply. */
  updatedAt: string | null;
  changedBy: ChangedBy | null;
}

const RSVP_SELECT = {
  id: true,
  displayName: true,
  phoneE164: true,
  side: true,
  groupName: true,
  maxSeats: true,
  inviteStatus: true,
  rsvpStatus: true,
  rsvp: {
    select: {
      peopleCount: true,
      mealChoice: true,
      dietaryNotes: true,
      wishesMessage: true,
      answers: true,
      submittedAt: true,
      updatedAt: true,
      changedBy: true,
    },
  },
} as const;

type SelectedGuest = {
  id: string;
  displayName: string;
  phoneE164: string | null;
  side: Side;
  groupName: string | null;
  maxSeats: number;
  inviteStatus: InviteStatus;
  rsvpStatus: RsvpStatus;
  rsvp: {
    peopleCount: number;
    mealChoice: string | null;
    dietaryNotes: string | null;
    wishesMessage: string | null;
    answers: unknown;
    submittedAt: Date;
    updatedAt: Date;
    changedBy: ChangedBy;
  } | null;
};

function toRow(g: SelectedGuest): RsvpRow {
  const r = g.rsvp;
  const replied = g.rsvpStatus !== "NO_REPLY";
  return {
    id: g.id,
    displayName: g.displayName,
    phoneE164: g.phoneE164,
    side: g.side,
    groupName: g.groupName,
    maxSeats: g.maxSeats,
    inviteStatus: g.inviteStatus,
    rsvpStatus: g.rsvpStatus,
    peopleCount: replied ? (r?.peopleCount ?? 0) : 0,
    mealChoice: r?.mealChoice ?? null,
    dietaryNotes: r?.dietaryNotes ?? null,
    wishesMessage: r?.wishesMessage ?? null,
    answers: asAnswers(r?.answers),
    repliedAt: replied && r ? r.submittedAt.toISOString() : null,
    updatedAt: r ? r.updatedAt.toISOString() : null,
    changedBy: r?.changedBy ?? null,
  };
}

/** One page of the RSVP table, with the same search and filters as the guest list. */
export async function listRsvps(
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
    select: RSVP_SELECT,
  });
  return {
    rows: guests.map(toRow).map((r) => (access.contact ? r : { ...r, phoneE164: null })),
    total,
    filtered,
    page,
    pageCount,
    groups: groups.map((g) => g.groupName).filter((g): g is string => Boolean(g)),
  };
}

/** Every guest with their reply, for exports (name order). */
export async function loadAllRsvps(weddingId: string): Promise<RsvpRow[]> {
  const guests = await db.guest.findMany({
    where: { weddingId, deletedAt: null },
    orderBy: [
      { side: "asc" },
      { groupName: { sort: "asc", nulls: "last" } },
      { displayName: "asc" },
    ],
    select: RSVP_SELECT,
  });
  return guests.map(toRow);
}

export interface WishRow {
  guestId: string;
  displayName: string;
  side: Side;
  message: string;
  approved: boolean;
  /** When the reply (and so the wish) last changed. */
  at: string;
}

/** Wishes from guests' replies, newest first (Section 6.6 moderation). */
export async function loadWishes(weddingId: string): Promise<WishRow[]> {
  const rows = await db.rsvp.findMany({
    where: { guest: { weddingId, deletedAt: null }, wishesMessage: { not: null } },
    orderBy: { updatedAt: "desc" },
    take: 1000,
    select: {
      guestId: true,
      wishesMessage: true,
      wishesApproved: true,
      updatedAt: true,
      guest: { select: { displayName: true, side: true } },
    },
  });
  return rows
    .filter((r) => r.wishesMessage)
    .map((r) => ({
      guestId: r.guestId,
      displayName: r.guest.displayName,
      side: r.guest.side,
      message: r.wishesMessage as string,
      approved: r.wishesApproved,
      at: r.updatedAt.toISOString(),
    }));
}
