"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import { parseInput, runAction } from "@/lib/actions";
import { logActivity } from "@/lib/activity";
import { assertGlobal, assertWedding } from "@/lib/auth/session";
import { generateUniqueCode, generateWeddingCode } from "@/lib/codes";
import { db } from "@/lib/db";
import { type ActionResult, ok } from "@/lib/result";
import { DEFAULT_TIMEZONE, zonedTimeToUtc } from "@/lib/time";
import {
  archiveWeddingSchema,
  createWeddingSchema,
  deleteWeddingSchema,
  weddingIdSchema,
} from "@/lib/validation/wedding";
import { DEFAULT_SECTIONS, DEFAULT_TEMPLATES, DEFAULT_TEXTS, LANGS } from "@/lib/wedding-defaults";
import { defaultSealInitials } from "@/lib/wedding-format";

import { afterWeddingChange } from "./setup-common";

const newWeddingCode = (): Promise<string> =>
  generateUniqueCode(generateWeddingCode, async (code) =>
    // Codes and custom slugs share the /i/<…> namespace.
    Boolean(
      await db.wedding.findFirst({
        where: { OR: [{ weddingCode: code }, { customSlug: code }] },
        select: { id: true },
      }),
    ),
  );

/** Super Admin: create a wedding from couple names + date. Everything else is filled in Setup. */
export async function createWedding(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const user = await assertGlobal("createWedding");
    const parsed = parseInput(createWeddingSchema, input);
    if (!parsed.ok) return parsed.result;
    const { brideName, groomName, date, time } = parsed.data;

    const wedding = await db.wedding.create({
      data: {
        weddingCode: await newWeddingCode(),
        brideFullName: brideName,
        groomFullName: groomName,
        brideShortName: brideName,
        groomShortName: groomName,
        sealInitials: defaultSealInitials(groomName, brideName),
        startAt: zonedTimeToUtc(date, time, DEFAULT_TIMEZONE),
        timezone: DEFAULT_TIMEZONE,
        sectionsEnabled: DEFAULT_SECTIONS,
        defaultLang: "EN",
        enabledLangs: ["EN"],
        createdById: user.id,
        updatedById: user.id,
        // Default texts for every language, so enabling Sinhala/Tamil later starts with good copy.
        texts: { create: LANGS.map((lang) => ({ lang, ...DEFAULT_TEXTS[lang] })) },
        templates: {
          create: (["INVITE", "REMINDER", "UPDATE"] as const).flatMap((kind) =>
            LANGS.map((lang) => ({ kind, lang, body: DEFAULT_TEMPLATES[kind][lang] })),
          ),
        },
      },
    });
    await logActivity({
      action: "wedding.created",
      entityType: "Wedding",
      entityId: wedding.id,
      weddingId: wedding.id,
      userId: user.id,
    });
    revalidatePath("/admin", "layout");
    return ok({ id: wedding.id });
  });
}

/** Super Admin: copy the setup (texts, events, photos, questions, templates, helpers), not guests. */
export async function duplicateWedding(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const parsed = parseInput(weddingIdSchema, input);
    if (!parsed.ok) return parsed.result;
    const { user } = await assertWedding(parsed.data.weddingId, "duplicate");

    const source = await db.wedding.findUniqueOrThrow({
      where: { id: parsed.data.weddingId },
      include: {
        texts: true,
        events: true,
        photos: true,
        questions: true,
        templates: true,
        members: true,
      },
    });
    const {
      id: _id,
      weddingCode: _code,
      customSlug: _slug,
      createdAt: _c,
      updatedAt: _u,
      deletedAt: _d,
      publishedAt: _p,
      scheduleChangedAt: _s,
      createdById: _cb,
      updatedById: _ub,
      texts,
      events,
      photos,
      questions,
      templates,
      members,
      ...fields
    } = source;
    // Strip ids/foreign keys from child rows; Prisma sets the new weddingId.
    const strip = <T extends { id: string; weddingId: string; createdAt: Date; updatedAt: Date }>(
      row: T,
    ): Omit<T, "id" | "weddingId" | "createdAt" | "updatedAt"> => {
      const { id: _i, weddingId: _w, createdAt: _ca, updatedAt: _ua, ...rest } = row;
      return rest;
    };
    const json = (v: Prisma.JsonValue | null) =>
      (v ?? undefined) as Prisma.InputJsonValue | undefined;

    const copy = await db.wedding.create({
      data: {
        ...fields,
        sectionsEnabled: fields.sectionsEnabled as Prisma.InputJsonValue,
        mealOptions: json(fields.mealOptions),
        weddingCode: await newWeddingCode(),
        status: "DRAFT",
        createdById: user.id,
        updatedById: user.id,
        texts: { create: texts.map(strip) },
        events: {
          create: events.map((e) => ({
            ...strip(e),
            titles: e.titles as Prisma.InputJsonValue,
            descriptions: json(e.descriptions),
          })),
        },
        // Same files: storage deletion must check no other Photo still uses the key (Phase 3).
        photos: { create: photos.map(strip) },
        questions: {
          create: questions.map((q) => ({
            ...strip(q),
            labels: q.labels as Prisma.InputJsonValue,
            options: json(q.options),
          })),
        },
        templates: { create: templates.map(strip) },
        members: { create: members.map((m) => ({ userId: m.userId, role: m.role })) },
      },
    });
    await logActivity({
      action: "wedding.duplicated",
      entityType: "Wedding",
      entityId: copy.id,
      weddingId: copy.id,
      userId: user.id,
      meta: { from: source.id },
    });
    revalidatePath("/admin", "layout"); // refresh lists, sidebar switcher and prefetched pages
    return ok({ id: copy.id });
  });
}

export async function setWeddingArchived(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(archiveWeddingSchema, input);
    if (!parsed.ok) return parsed.result;
    const { wedding, user } = await assertWedding(parsed.data.weddingId, "archive");

    // Unarchiving returns to Published if it was published before, otherwise Draft.
    const status = parsed.data.archived ? "ARCHIVED" : wedding.publishedAt ? "PUBLISHED" : "DRAFT";
    await db.wedding.update({ where: { id: wedding.id }, data: { status, updatedById: user.id } });
    await logActivity({
      action: parsed.data.archived ? "wedding.archived" : "wedding.unarchived",
      entityType: "Wedding",
      entityId: wedding.id,
      weddingId: wedding.id,
      userId: user.id,
    });
    afterWeddingChange(wedding.id); // admin lists + the public invitation
    return ok();
  });
}

/** Super Admin: soft delete (Section 9). The public link then shows "not found". */
export async function deleteWedding(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(deleteWeddingSchema, input);
    if (!parsed.ok) return parsed.result;
    const { wedding, user } = await assertWedding(parsed.data.weddingId, "delete");

    await db.wedding.update({
      where: { id: wedding.id },
      data: { deletedAt: new Date(), updatedById: user.id },
    });
    await logActivity({
      action: "wedding.deleted",
      entityType: "Wedding",
      entityId: wedding.id,
      weddingId: wedding.id,
      userId: user.id,
    });
    afterWeddingChange(wedding.id); // admin lists + the public invitation
    return ok();
  });
}
