"use server";

import type { z } from "zod";

import { Prisma } from "@/generated/prisma/client";
import { parseInput, runAction } from "@/lib/actions";
import { logActivity } from "@/lib/activity";
import { assertWedding, type WeddingContext } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { parseMapsUrl } from "@/lib/maps";
import { normalizePhone } from "@/lib/phone";
import { type ActionResult, ActionError, fail, ok } from "@/lib/result";
import { zonedTimeToUtc } from "@/lib/time";
import {
  coupleSchema,
  musicSchema,
  rsvpSchema,
  sectionEnvelope,
  setStatusSchema,
  slugSchema,
  templatesSchema,
  textsSchema,
  themeSchema,
  venueSchema,
} from "@/lib/validation/setup";
import { LANGS } from "@/lib/wedding-defaults";

import { isReadyToPublish, publishChecklist } from "./checklist";
import {
  afterWeddingChange,
  type EditConflict,
  findConflict,
  nullIfEmpty,
  touchWedding,
} from "./setup-common";

/** `updatedAt` is the new version the form continues from. */
export type SaveResult = ActionResult<{ conflict: EditConflict | null; updatedAt: string }>;

/**
 * Shared flow for every setup tab: validate → check access (edit) → note a concurrent edit →
 * apply in one transaction → log → refresh caches. Last save wins (Section 8.4).
 */
async function saveSection<S extends z.ZodType>(
  input: unknown,
  schema: S,
  section: string,
  apply: (tx: Prisma.TransactionClient, values: z.infer<S>, ctx: WeddingContext) => Promise<void>,
): Promise<SaveResult> {
  return runAction(async () => {
    const parsed = parseInput(sectionEnvelope(schema), input);
    if (!parsed.ok) return parsed.result;
    // TypeScript cannot resolve the envelope's shape for a generic schema; it is fixed above.
    const { weddingId, expectedUpdatedAt, values } = parsed.data as {
      weddingId: string;
      expectedUpdatedAt: string;
      values: z.infer<S>;
    };
    const ctx = await assertWedding(weddingId, "edit");

    const conflict = await findConflict(ctx.wedding, expectedUpdatedAt, ctx.user.id);
    const saved = await db.$transaction(async (tx) => {
      await apply(tx, values as z.infer<S>, ctx);
      return touchWedding(tx, weddingId, ctx.user.id);
    });
    await logActivity({
      action: "wedding.updated",
      entityType: "Wedding",
      entityId: weddingId,
      weddingId,
      userId: ctx.user.id,
      meta: { section },
    });
    afterWeddingChange(weddingId);
    return ok({ conflict, updatedAt: saved.updatedAt.toISOString() });
  });
}

const phoneOrNull = (raw: string): string | null => {
  if (!raw.trim()) return null;
  const result = normalizePhone(raw);
  if (!result.ok) throw new ActionError(result.error);
  return result.e164;
};

/** End time on the same day, or the next day when it is not after the start (e.g. 01:00). */
function endAfter(startAt: Date, date: string, endTime: string, timeZone: string): Date | null {
  if (!endTime) return null;
  const end = zonedTimeToUtc(date, endTime, timeZone);
  return end > startAt ? end : new Date(end.getTime() + 24 * 60 * 60 * 1000);
}

// a) Couple and family
export async function saveCouple(input: unknown): Promise<SaveResult> {
  return saveSection(input, coupleSchema, "couple", async (tx, v, { wedding }) => {
    await tx.wedding.update({
      where: { id: wedding.id },
      data: {
        groomFullName: v.groomFullName,
        brideFullName: v.brideFullName,
        groomShortName: v.groomShortName,
        brideShortName: v.brideShortName,
        sealInitials: v.sealInitials,
        groomPhone: phoneOrNull(v.groomPhone),
        bridePhone: phoneOrNull(v.bridePhone),
        showGroomPhone: v.showGroomPhone,
        showBridePhone: v.showBridePhone,
      },
    });
    for (const lang of LANGS) {
      const family = {
        parentsBlessing: nullIfEmpty(v.family[lang].parentsBlessing),
        groomParents: nullIfEmpty(v.family[lang].groomParents),
        brideParents: nullIfEmpty(v.family[lang].brideParents),
      };
      await tx.weddingText.upsert({
        where: { weddingId_lang: { weddingId: wedding.id, lang } },
        create: { weddingId: wedding.id, lang, ...family },
        update: family,
      });
    }
  });
}

// b) Date and venue
export async function saveVenue(input: unknown): Promise<SaveResult> {
  return saveSection(input, venueSchema, "venue", async (tx, v, { wedding }) => {
    const tz = wedding.timezone;
    const startAt = zonedTimeToUtc(v.date, v.startTime, tz);
    const endAt = endAfter(startAt, v.date, v.endTime, tz);

    // Coordinates typed in win; otherwise take them from the pasted maps link if it has any.
    const fromLink = v.mapsUrl ? parseMapsUrl(v.mapsUrl) : null;
    const latitude = v.latitude ? Number(v.latitude) : (fromLink?.lat ?? null);
    const longitude = v.longitude ? Number(v.longitude) : (fromLink?.lng ?? null);

    const venueName = nullIfEmpty(v.venueName);
    const address = nullIfEmpty(v.address);
    const hallName = nullIfEmpty(v.hallName);
    const moved = startAt.getTime() - wedding.startAt.getTime();
    const scheduleChanged =
      moved !== 0 ||
      venueName !== wedding.venueName ||
      hallName !== wedding.hallName ||
      address !== wedding.address;
    // Banner "send an update message" (Section 8.4) only matters once invites went out.
    const invitesSent =
      scheduleChanged &&
      (await tx.guest.count({
        where: { weddingId: wedding.id, deletedAt: null, inviteStatus: { not: "NOT_SENT" } },
      })) > 0;

    await tx.wedding.update({
      where: { id: wedding.id },
      data: {
        startAt,
        endAt,
        venueName,
        hallName,
        address,
        mapsUrl: nullIfEmpty(v.mapsUrl),
        latitude,
        longitude,
        dressCode: nullIfEmpty(v.dressCode),
        ...(invitesSent ? { scheduleChangedAt: new Date() } : {}),
      },
    });

    if (v.shiftEvents && moved !== 0) {
      const events = await tx.event.findMany({ where: { weddingId: wedding.id } });
      for (const e of events) {
        await tx.event.update({
          where: { id: e.id },
          data: {
            startAt: new Date(e.startAt.getTime() + moved),
            endAt: e.endAt ? new Date(e.endAt.getTime() + moved) : null,
          },
        });
      }
    }
  });
}

// e) Music
export async function saveMusic(input: unknown): Promise<SaveResult> {
  return saveSection(input, musicSchema, "music", async (tx, v, { wedding }) => {
    let musicTrackKey: string | null = null;
    if (v.source === "library" && v.musicTrackKey) {
      const track = await tx.musicTrack.findFirst({
        where: { key: v.musicTrackKey, isActive: true },
      });
      if (!track) throw new ActionError("That track is no longer available. Choose another.");
      musicTrackKey = track.key;
    }
    if (v.musicEnabled && v.source === "upload" && !wedding.musicFileUrl) {
      throw new ActionError("Upload an MP3 first, or choose a built-in track.");
    }
    await tx.wedding.update({
      where: { id: wedding.id },
      data: {
        musicEnabled: v.musicEnabled,
        musicTrackKey,
        musicStartSec: v.musicStartSec,
        musicVolume: Math.round(v.musicVolume * 100) / 100,
      },
    });
  });
}

// f) Theme and design
export async function saveTheme(input: unknown): Promise<SaveResult> {
  return saveSection(input, themeSchema, "theme", async (tx, v, { wedding }) => {
    await tx.wedding.update({
      where: { id: wedding.id },
      data: {
        themeKey: v.themeKey,
        accentColor: nullIfEmpty(v.accentColor.toLowerCase()),
        sectionsEnabled: v.sections,
      },
    });
  });
}

// g) Texts and languages
export async function saveTexts(input: unknown): Promise<SaveResult> {
  return saveSection(input, textsSchema, "texts", async (tx, v, { wedding }) => {
    // Keep the order EN, SI, TA regardless of click order.
    const enabledLangs = LANGS.filter((l) => v.enabledLangs.includes(l));
    await tx.wedding.update({
      where: { id: wedding.id },
      data: { defaultLang: v.defaultLang, enabledLangs },
    });
    for (const lang of LANGS) {
      const t = v.texts[lang];
      const data = {
        welcomeText: nullIfEmpty(t.welcomeText),
        invitationText: nullIfEmpty(t.invitationText),
        closingNote: nullIfEmpty(t.closingNote),
        rsvpIntro: nullIfEmpty(t.rsvpIntro),
      };
      await tx.weddingText.upsert({
        where: { weddingId_lang: { weddingId: wedding.id, lang } },
        create: { weddingId: wedding.id, lang, ...data },
        update: data,
      });
    }
  });
}

// h) RSVP settings and custom questions
export async function saveRsvp(input: unknown): Promise<SaveResult> {
  return saveSection(input, rsvpSchema, "rsvp", async (tx, v, { wedding }) => {
    const rsvpDeadline = v.deadlineDate
      ? zonedTimeToUtc(v.deadlineDate, v.deadlineTime, wedding.timezone)
      : null;
    if (rsvpDeadline && rsvpDeadline > wedding.startAt) {
      throw new ActionError("The RSVP deadline must be before the wedding starts.");
    }

    await tx.wedding.update({
      where: { id: wedding.id },
      data: {
        rsvpDeadline,
        allowMaybe: v.allowMaybe,
        defaultMaxSeats: v.defaultMaxSeats,
        askWishes: v.askWishes,
        askMeal: v.askMeal,
        mealOptions: v.mealOptions,
        askDietary: v.askDietary,
        allowPublicRsvp: v.allowPublicRsvp,
        showWishesWall: v.showWishesWall,
      },
    });

    // Sync custom questions: update kept ones, create new ones, delete removed ones.
    const existing = await tx.rsvpQuestion.findMany({
      where: { weddingId: wedding.id },
      select: { id: true },
    });
    const existingIds = new Set(existing.map((q) => q.id));
    const keptIds = new Set(v.questions.flatMap((q) => (q.id ? [q.id] : [])));
    for (const id of keptIds) {
      if (!existingIds.has(id))
        throw new ActionError("A question was removed by someone else. Reload the page.");
    }
    await tx.rsvpQuestion.deleteMany({
      where: { weddingId: wedding.id, id: { notIn: [...keptIds] } },
    });
    for (const [sortOrder, q] of v.questions.entries()) {
      const data = {
        type: q.type,
        required: q.required,
        labels: q.labels,
        options: q.type === "SINGLE_CHOICE" ? q.options : undefined,
        sortOrder,
      };
      if (q.id) {
        await tx.rsvpQuestion.update({
          where: { id: q.id },
          data: { ...data, options: data.options ?? Prisma.DbNull },
        });
      } else {
        await tx.rsvpQuestion.create({ data: { ...data, weddingId: wedding.id } });
      }
    }
  });
}

// i) Message templates
export async function saveTemplates(input: unknown): Promise<SaveResult> {
  return saveSection(input, templatesSchema, "templates", async (tx, v, { wedding }) => {
    if (!v.INVITE[wedding.defaultLang].trim()) {
      throw new ActionError("The invite message in the default language cannot be empty.");
    }
    for (const kind of ["INVITE", "REMINDER", "UPDATE"] as const) {
      for (const lang of LANGS) {
        const body = v[kind][lang];
        await tx.messageTemplate.upsert({
          where: { weddingId_kind_lang: { weddingId: wedding.id, kind, lang } },
          create: { weddingId: wedding.id, kind, lang, body },
          update: { body },
        });
      }
    }
  });
}

// j) Publish
export async function setWeddingStatus(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(setStatusSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, status } = parsed.data;
    const { wedding, user } = await assertWedding(
      weddingId,
      status === "ARCHIVED" ? "archive" : "edit",
    );

    if (status === "PUBLISHED") {
      const [hasMainPhoto, eventCount] = await Promise.all([
        db.photo.count({ where: { weddingId, type: "MAIN" } }).then(Boolean),
        db.event.count({ where: { weddingId } }),
      ]);
      const checklist = publishChecklist({ ...wedding, hasMainPhoto, eventCount });
      if (!isReadyToPublish(checklist)) {
        const missing = checklist.filter((i) => !i.done).map((i) => i.label.toLowerCase());
        return fail(`Before publishing, add: ${missing.join(", ")}.`);
      }
    }

    await db.wedding.update({
      where: { id: weddingId },
      data: {
        status,
        updatedById: user.id,
        // publishedAt = when it went live; cleared when taken back to Draft.
        ...(status === "PUBLISHED" ? { publishedAt: wedding.publishedAt ?? new Date() } : {}),
        ...(status === "DRAFT" ? { publishedAt: null } : {}),
      },
    });
    await logActivity({
      action: `wedding.${status.toLowerCase()}`,
      entityType: "Wedding",
      entityId: weddingId,
      weddingId,
      userId: user.id,
    });
    afterWeddingChange(weddingId);
    return ok();
  });
}

export async function saveCustomSlug(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(slugSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, customSlug } = parsed.data;
    const { user } = await assertWedding(weddingId, "edit");

    if (customSlug) {
      // Must not clash with another wedding's slug *or* code (both work in /i/<…>).
      const clash = await db.wedding.findFirst({
        where: {
          id: { not: weddingId },
          OR: [{ customSlug }, { weddingCode: customSlug }],
        },
        select: { id: true },
      });
      if (clash)
        return fail("That link name is already taken. Try another.", { customSlug: ["Taken"] });
    }
    await db.wedding.update({
      where: { id: weddingId },
      data: { customSlug: customSlug || null, updatedById: user.id },
    });
    await logActivity({
      action: "wedding.updated",
      entityType: "Wedding",
      entityId: weddingId,
      weddingId,
      userId: user.id,
      meta: { section: "link" },
    });
    afterWeddingChange(weddingId);
    return ok();
  });
}
