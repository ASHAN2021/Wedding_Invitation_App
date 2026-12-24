"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { Lang } from "@/generated/prisma/enums";
import { parseInput, runAction } from "@/lib/actions";
import { logActivity } from "@/lib/activity";
import { assertWedding } from "@/lib/auth/session";
import { generateGuestCode, generateUniqueCode } from "@/lib/codes";
import { db } from "@/lib/db";
import { pick } from "@/lib/i18n";
import { resolveLocalizedJson } from "@/lib/invitation/resolve";
import { appBaseUrl, invitePath } from "@/lib/invitation/links";
import { canOnWedding } from "@/lib/permissions";
import { normalizePhone } from "@/lib/phone";
import { type ActionResult, ActionError, ok } from "@/lib/result";
import {
  bulkUpdateGuestsSchema,
  deleteGuestsSchema,
  guestRefSchema,
  saveGuestSchema,
} from "@/lib/validation/guests";
import { LANGS } from "@/lib/wedding-defaults";
import { afterWeddingChange } from "@/lib/weddings/setup-common";

import {
  checkImportRows,
  type ImportCheck,
  IMPORT_FIELDS,
  MAX_IMPORT_COLUMNS,
  MAX_IMPORT_ROWS,
} from "./import";

/** A save either happens, or comes back with warnings the admin must accept first. */
export type SaveOutcome = { saved: true; id: string } | { saved: false; warnings: string[] };

const weddingPath = (w: { customSlug: string | null; weddingCode: string }) =>
  w.customSlug ?? w.weddingCode;

async function uniqueGuestCode(): Promise<string> {
  return generateUniqueCode(generateGuestCode, async (code) =>
    Boolean(await db.guest.findUnique({ where: { guestCode: code }, select: { id: true } })),
  );
}

async function duplicatePhoneOwner(weddingId: string, phoneE164: string, exceptId?: string) {
  return db.guest.findFirst({
    where: {
      weddingId,
      phoneE164,
      deletedAt: null,
      ...(exceptId ? { id: { not: exceptId } } : {}),
    },
    select: { displayName: true },
  });
}

/** Add or edit one guest (Section 6.4). Warns about a duplicate phone or seats below a reply. */
export async function saveGuest(input: unknown): Promise<ActionResult<SaveOutcome>> {
  return runAction(async () => {
    const parsed = parseInput(saveGuestSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, guestId, expectedUpdatedAt, values: v, confirmed } = parsed.data;
    const { user } = await assertWedding(weddingId, "edit");

    const phone = v.phone ? normalizePhone(v.phone) : null;
    if (phone && !phone.ok) throw new ActionError(phone.error);
    const phoneE164 = phone?.ok ? phone.e164 : null;

    const existing = guestId
      ? await db.guest.findFirst({
          where: { id: guestId, weddingId, deletedAt: null },
          include: { rsvp: { select: { status: true, peopleCount: true } } },
        })
      : null;
    if (guestId && !existing) throw new ActionError("That guest was deleted. Reload the page.");

    if (!confirmed) {
      const warnings: string[] = [];
      if (phoneE164 && phoneE164 !== existing?.phoneE164) {
        const owner = await duplicatePhoneOwner(weddingId, phoneE164, guestId);
        if (owner) warnings.push(`${owner.displayName} already has this phone number.`);
      }
      const reply = existing?.rsvp;
      if (reply && reply.status !== "NOT_ATTENDING" && reply.peopleCount > v.maxSeats) {
        warnings.push(
          `${existing.displayName} replied for ${reply.peopleCount} people, more than ${v.maxSeats} seats. The reply is kept and flagged on the dashboard.`,
        );
      }
      if (warnings.length > 0) return ok<SaveOutcome>({ saved: false, warnings });
    }

    const data = {
      displayName: v.displayName,
      phoneE164,
      side: v.side,
      groupName: v.groupName || null,
      maxSeats: v.maxSeats,
      lang: v.lang === "" ? null : v.lang,
      notes: v.notes || null,
    };

    let id: string;
    if (existing) {
      const updated = await db.guest.updateMany({
        where: {
          id: existing.id,
          deletedAt: null,
          ...(expectedUpdatedAt ? { updatedAt: new Date(expectedUpdatedAt) } : {}),
        },
        data,
      });
      if (updated.count === 0) {
        throw new ActionError(
          "Someone else changed this guest a moment ago. Close this and open it again to see the latest.",
        );
      }
      id = existing.id;
    } else {
      const created = await db.guest.create({
        data: { ...data, weddingId, guestCode: await uniqueGuestCode(), source: "ADMIN" },
      });
      id = created.id;
    }

    await logActivity({
      action: existing ? "guest.updated" : "guest.created",
      entityType: "Guest",
      entityId: id,
      weddingId,
      userId: user.id,
    });
    // The name shows on the wishes wall, so edits refresh the cached invitation too.
    if (existing) afterWeddingChange(weddingId);
    else revalidatePath("/admin", "layout");
    return ok<SaveOutcome>({ saved: true, id });
  });
}

/** Soft delete (Section 8.4): replies and history stay for the record. */
export async function deleteGuests(input: unknown): Promise<ActionResult<{ count: number }>> {
  return runAction(async () => {
    const parsed = parseInput(deleteGuestsSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, guestIds } = parsed.data;
    const { user } = await assertWedding(weddingId, "edit");

    const { count } = await db.guest.updateMany({
      where: { id: { in: guestIds }, weddingId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    await logActivity({
      action: "guest.deleted",
      entityType: "Guest",
      entityId: guestIds.length === 1 ? guestIds[0] : null,
      weddingId,
      userId: user.id,
      meta: { count },
    });
    afterWeddingChange(weddingId);
    return ok({ count });
  });
}

/** `count: null` = nothing saved yet; the admin must accept the warnings first. */
export type BulkOutcome = { count: number | null; warnings: string[] };

/** Change side, group and/or max seats for many guests at once. */
export async function bulkUpdateGuests(input: unknown): Promise<ActionResult<BulkOutcome>> {
  return runAction(async () => {
    const parsed = parseInput(bulkUpdateGuestsSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, guestIds, changes, confirmed } = parsed.data;
    const { user } = await assertWedding(weddingId, "edit");
    const where = { id: { in: guestIds }, weddingId, deletedAt: null };

    if (changes.maxSeats !== undefined && !confirmed) {
      const over = await db.guest.count({
        where: {
          ...where,
          rsvp: { status: { in: ["ATTENDING", "MAYBE"] }, peopleCount: { gt: changes.maxSeats } },
        },
      });
      if (over > 0) {
        return ok<BulkOutcome>({
          count: null,
          warnings: [
            `${over} of these guests replied for more than ${changes.maxSeats} people. Their replies are kept and flagged on the dashboard.`,
          ],
        });
      }
    }

    const { count } = await db.guest.updateMany({
      where,
      data: {
        ...(changes.side ? { side: changes.side } : {}),
        ...(changes.groupName !== undefined ? { groupName: changes.groupName || null } : {}),
        ...(changes.maxSeats !== undefined ? { maxSeats: changes.maxSeats } : {}),
      },
    });
    await logActivity({
      action: "guest.bulkUpdated",
      entityType: "Guest",
      weddingId,
      userId: user.id,
      meta: { count, changes },
    });
    revalidatePath("/admin", "layout");
    return ok<BulkOutcome>({ count, warnings: [] });
  });
}

/** New link code (Section 5, rule 5): the old link then shows the generic invitation. */
export async function regenerateGuestCode(
  input: unknown,
): Promise<ActionResult<{ guestCode: string; link: string }>> {
  return runAction(async () => {
    const parsed = parseInput(guestRefSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, guestId } = parsed.data;
    const { wedding, user } = await assertWedding(weddingId, "edit");

    const guestCode = await uniqueGuestCode();
    const { count } = await db.guest.updateMany({
      where: { id: guestId, weddingId, deletedAt: null },
      data: { guestCode },
    });
    if (count === 0) throw new ActionError("That guest was deleted. Reload the page.");
    await logActivity({
      action: "guest.codeRegenerated",
      entityType: "Guest",
      entityId: guestId,
      weddingId,
      userId: user.id,
    });
    revalidatePath("/admin", "layout");
    return ok({ guestCode, link: `${appBaseUrl()}${invitePath(weddingPath(wedding), guestCode)}` });
  });
}

export interface GuestDetail {
  id: string;
  displayName: string;
  phoneE164: string | null;
  side: string;
  groupName: string | null;
  maxSeats: number;
  lang: Lang | null;
  /** Private notes and the personal link: editors only. */
  notes: string | null;
  link: string | null;
  source: string;
  inviteStatus: string;
  sentAt: Date | null;
  firstOpenedAt: Date | null;
  lastOpenedAt: Date | null;
  openCount: number;
  createdAt: Date;
  updatedAt: string;
  rsvp: {
    status: string;
    peopleCount: number;
    meal: string | null;
    dietaryNotes: string | null;
    wishesMessage: string | null;
    wishesApproved: boolean;
    answers: { question: string; answer: string }[];
    submittedAt: Date;
    updatedAt: Date;
    overSeats: boolean;
  } | null;
  history: { at: Date; status: string; peopleCount: number; by: string }[];
}

/** Everything about one guest for the detail drawer. */
export async function getGuestDetail(input: unknown): Promise<ActionResult<GuestDetail>> {
  return runAction(async () => {
    const parsed = parseInput(guestRefSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, guestId } = parsed.data;
    const { wedding, access } = await assertWedding(weddingId, "view");
    const canEdit = canOnWedding(access, "edit");

    const guest = await db.guest.findFirst({
      where: { id: guestId, weddingId, deletedAt: null },
      include: {
        rsvp: { include: { history: { orderBy: { createdAt: "desc" }, take: 50 } } },
      },
    });
    if (!guest) throw new ActionError("That guest was deleted. Reload the page.");

    const lang = wedding.defaultLang;
    const langs = [lang, ...LANGS.filter((l) => l !== lang)];
    const label = (json: unknown) => pick(resolveLocalizedJson(json, langs, lang), lang);

    let answers: { question: string; answer: string }[] = [];
    let meal: string | null = null;
    const history: GuestDetail["history"] = [];
    if (guest.rsvp) {
      const questions = await db.rsvpQuestion.findMany({
        where: { weddingId },
        orderBy: { sortOrder: "asc" },
      });
      const stored = (guest.rsvp.answers ?? {}) as Record<string, unknown>;
      answers = questions
        .filter((q) => stored[q.id] !== undefined)
        .map((q) => {
          const value = stored[q.id];
          let answer = String(value);
          if (typeof value === "boolean") answer = value ? "Yes" : "No";
          else if (q.type === "SINGLE_CHOICE" && Array.isArray(q.options)) {
            const option = (q.options as { key?: string; labels?: unknown }[]).find(
              (o) => o.key === value,
            );
            if (option) answer = label(option.labels);
          }
          return { question: label(q.labels), answer };
        });
      if (guest.rsvp.mealChoice && Array.isArray(wedding.mealOptions)) {
        const option = (wedding.mealOptions as { key?: string; labels?: unknown }[]).find(
          (o) => o.key === guest.rsvp?.mealChoice,
        );
        meal = option ? label(option.labels) : guest.rsvp.mealChoice;
      }
      const userIds = [
        ...new Set(
          guest.rsvp.history.map((h) => h.changedByUserId).filter((x): x is string => !!x),
        ),
      ];
      const users = userIds.length
        ? await db.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, name: true },
          })
        : [];
      for (const h of guest.rsvp.history) {
        history.push({
          at: h.createdAt,
          status: h.status,
          peopleCount: h.peopleCount,
          by:
            h.changedBy === "GUEST"
              ? "Guest"
              : (users.find((u) => u.id === h.changedByUserId)?.name ?? "Admin"),
        });
      }
    }

    const r = guest.rsvp;
    return ok<GuestDetail>({
      id: guest.id,
      displayName: guest.displayName,
      // Contact details are for editors only (Section 12).
      phoneE164: canEdit ? guest.phoneE164 : null,
      side: guest.side,
      groupName: guest.groupName,
      maxSeats: guest.maxSeats,
      lang: guest.lang,
      notes: canEdit ? guest.notes : null,
      link: canEdit ? `${appBaseUrl()}${invitePath(weddingPath(wedding), guest.guestCode)}` : null,
      source: guest.source,
      inviteStatus: guest.inviteStatus,
      sentAt: guest.sentAt,
      firstOpenedAt: guest.firstOpenedAt,
      lastOpenedAt: guest.lastOpenedAt,
      openCount: guest.openCount,
      createdAt: guest.createdAt,
      updatedAt: guest.updatedAt.toISOString(),
      rsvp: r
        ? {
            status: r.status,
            peopleCount: r.peopleCount,
            meal,
            dietaryNotes: r.dietaryNotes,
            wishesMessage: r.wishesMessage,
            wishesApproved: r.wishesApproved,
            answers,
            submittedAt: r.submittedAt,
            updatedAt: r.updatedAt,
            overSeats: r.status !== "NOT_ATTENDING" && r.peopleCount > guest.maxSeats,
          }
        : null,
      history,
    });
  });
}

const importSchema = z.object({
  weddingId: z.string().min(1).max(40),
  mapping: z.partialRecord(
    z.enum(IMPORT_FIELDS.map((f) => f.key) as [string, ...string[]]),
    z
      .number()
      .int()
      .min(0)
      .max(MAX_IMPORT_COLUMNS - 1),
  ),
  rows: z
    .array(z.array(z.string().max(1000)).max(MAX_IMPORT_COLUMNS))
    .min(1)
    .max(MAX_IMPORT_ROWS, `Import at most ${MAX_IMPORT_ROWS} rows at a time`),
  skipDuplicates: z.boolean().default(true),
});

async function checkImport(input: unknown) {
  const parsed = parseInput(importSchema, input);
  if (!parsed.ok) throw new ActionError(parsed.result.ok ? "Invalid input" : parsed.result.error);
  const { weddingId, mapping, rows, skipDuplicates } = parsed.data;
  if (mapping.displayName === undefined) throw new ActionError("Choose the column with the names.");
  const { wedding, user } = await assertWedding(weddingId, "edit");
  const existing = await db.guest.findMany({
    where: { weddingId, deletedAt: null, phoneE164: { not: null } },
    select: { phoneE164: true, displayName: true },
  });
  const check = checkImportRows(rows, mapping, {
    defaultMaxSeats: wedding.defaultMaxSeats,
    existing: new Map(existing.map((g) => [g.phoneE164 as string, g.displayName])),
  });
  return { check, weddingId, user, skipDuplicates };
}

/** Step 3 of the import: row-by-row check, nothing saved. */
export async function previewImport(input: unknown): Promise<ActionResult<ImportCheck>> {
  return runAction(async () => {
    const result = await checkImport(input);
    return ok(result.check);
  });
}

/** Step 4: save the valid rows. Duplicates are skipped unless the admin chose to keep them. */
export async function commitImport(
  input: unknown,
): Promise<ActionResult<{ added: number; skipped: number; failed: number }>> {
  return runAction(async () => {
    const result = await checkImport(input);
    const { check, weddingId, user, skipDuplicates } = result;

    const toAdd = check.results.filter((r) => r.guest && !(skipDuplicates && r.duplicateOf));
    const codes = new Set<string>();
    while (codes.size < toAdd.length) codes.add(generateGuestCode());
    // Codes are random; replace the (astronomically rare) ones already in use.
    const taken = await db.guest.findMany({
      where: { guestCode: { in: [...codes] } },
      select: { guestCode: true },
    });
    for (const { guestCode } of taken) {
      codes.delete(guestCode);
      codes.add(await uniqueGuestCode());
    }
    const codeList = [...codes];

    const { count } = await db.guest.createMany({
      data: toAdd.map((r, i) => ({
        ...(r.guest as NonNullable<typeof r.guest>),
        weddingId,
        guestCode: codeList[i] as string,
        source: "IMPORT" as const,
      })),
    });
    const summary = {
      added: count,
      skipped: check.results.length - check.invalid - toAdd.length,
      failed: check.invalid,
    };
    await logActivity({
      action: "guest.imported",
      entityType: "Guest",
      weddingId,
      userId: user.id,
      meta: summary,
    });
    revalidatePath("/admin", "layout");
    return ok(summary);
  });
}
