"use server";

import { updateTag } from "next/cache";
import { headers } from "next/headers";

import type { Prisma } from "@/generated/prisma/client";
import { logActivity } from "@/lib/activity";
import { generateGuestCode, generateUniqueCode } from "@/lib/codes";
import { db } from "@/lib/db";
import type { MessageKey } from "@/lib/i18n";
import { toReply } from "@/lib/invitation/data";
import type { InviteReply } from "@/lib/invitation/types";
import { normalizePhone } from "@/lib/phone";
import { clientIp, rateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { DEFAULT_SECTIONS } from "@/lib/wedding-defaults";
import { weddingTag } from "@/lib/weddings/cache";

import { checkRsvp, type RsvpConfig, rsvpInputSchema, rsvpOpen } from "./rules";

export type RsvpResult =
  | {
      ok: true;
      reply: InviteReply;
      /** Set when a public reply created a guest: their new personal code. */
      newGuestCode: string | null;
    }
  | { ok: false; error: MessageKey; fieldErrors?: Record<string, MessageKey> };

const fail = (error: MessageKey, fieldErrors?: Record<string, MessageKey>): RsvpResult =>
  fieldErrors ? { ok: false, error, fieldErrors } : { ok: false, error };

const isMessageKey = (value: string): value is MessageKey => value.startsWith("rsvp.error.");

function optionKeys(value: unknown): string[] {
  return (Array.isArray(value) ? value : [])
    .map((o) => (o && typeof o === "object" ? (o as { key?: unknown }).key : null))
    .filter((k): k is string => typeof k === "string");
}

function sectionOn(sections: unknown): boolean {
  const v = sections && typeof sections === "object" ? (sections as { rsvp?: unknown }).rsvp : null;
  return typeof v === "boolean" ? v : DEFAULT_SECTIONS.rsvp;
}

/**
 * A guest's RSVP (Section 7.4), from the invitation page. Checks: the wedding is published, its
 * RSVP is on and before the deadline, the guest code belongs to it (or public replies are allowed),
 * the answers fit the wedding's settings, and the rate limits. Every change is kept in RsvpHistory.
 */
export async function submitRsvp(raw: unknown): Promise<RsvpResult> {
  try {
    const parsed = rsvpInputSchema.safeParse(raw);
    if (!parsed.success) {
      const fieldErrors: Record<string, MessageKey> = {};
      for (const issue of parsed.error.issues) {
        fieldErrors[issue.path.join(".")] = isMessageKey(issue.message)
          ? issue.message
          : "rsvp.error.check";
      }
      return fail("rsvp.error.check", fieldErrors);
    }
    const input = parsed.data;

    const h = await headers();
    const ip = clientIp(h);
    const userAgent = h.get("user-agent")?.slice(0, 300) ?? null;
    const limits = [rateLimit(RATE_LIMITS.rsvpIp, ip)];
    if (input.guestCode) limits.push(rateLimit(RATE_LIMITS.rsvpGuest, input.guestCode));
    else limits.push(rateLimit(RATE_LIMITS.rsvpPublic, ip));
    if ((await Promise.all(limits)).some((r) => !r.allowed)) return fail("rsvp.error.rateLimited");

    const code = input.wedding.toLowerCase();
    const wedding = await db.wedding.findFirst({
      where: { deletedAt: null, OR: [{ weddingCode: code }, { customSlug: code }] },
      include: { questions: { orderBy: { sortOrder: "asc" } } },
    });
    const now = new Date();
    if (
      !wedding ||
      !sectionOn(wedding.sectionsEnabled) ||
      !rsvpOpen(
        { status: wedding.status, deadline: wedding.rsvpDeadline, startAt: wedding.startAt },
        now,
      )
    ) {
      return fail("rsvp.error.closed");
    }

    const guest = input.guestCode
      ? await db.guest.findFirst({
          where: { guestCode: input.guestCode, weddingId: wedding.id, deletedAt: null },
          include: { rsvp: true },
        })
      : null;
    // No (valid) guest code: only a public reply on a wedding that allows it.
    const isPublic = !guest;
    if (isPublic && (!wedding.allowPublicRsvp || !input.guest)) return fail("rsvp.error.closed");

    let phoneE164: string | null = null;
    if (isPublic && input.guest) {
      const phone = normalizePhone(input.guest.phone);
      if (!phone.ok) return fail("rsvp.error.check", { "guest.phone": "rsvp.error.phone" });
      phoneE164 = phone.e164;
    }

    const config: RsvpConfig = {
      allowMaybe: wedding.allowMaybe,
      maxSeats: guest?.maxSeats ?? wedding.defaultMaxSeats,
      askMeal: wedding.askMeal,
      mealKeys: optionKeys(wedding.mealOptions),
      askDietary: wedding.askDietary,
      askWishes: wedding.askWishes,
      questions: wedding.questions.map((q) => ({
        id: q.id,
        type: q.type,
        required: q.required,
        optionKeys: optionKeys(q.options),
      })),
    };
    const checked = checkRsvp(input, config);
    if (!checked.ok) return fail("rsvp.error.check", checked.fieldErrors);
    const data = checked.data;

    const newGuestCode = isPublic
      ? await generateUniqueCode(generateGuestCode, async (c) =>
          Boolean(await db.guest.findUnique({ where: { guestCode: c }, select: { id: true } })),
        )
      : null;

    const previous = guest?.rsvp ?? null;
    // A changed wish needs approving again before it shows on the wall.
    const wishesApproved =
      previous !== null && previous.wishesMessage === data.wishesMessage
        ? previous.wishesApproved
        : false;

    const saved = await db.$transaction(async (tx) => {
      const target =
        guest ??
        (await tx.guest.create({
          data: {
            weddingId: wedding.id,
            guestCode: newGuestCode as string,
            displayName: input.guest?.name ?? "",
            phoneE164,
            maxSeats: wedding.defaultMaxSeats,
            lang: input.lang,
            source: "PUBLIC",
            inviteStatus: "OPENED",
            firstOpenedAt: now,
            lastOpenedAt: now,
            openCount: 1,
          },
        }));

      const fields = {
        status: data.status,
        peopleCount: data.peopleCount,
        mealChoice: data.mealChoice,
        dietaryNotes: data.dietaryNotes,
        wishesMessage: data.wishesMessage,
        wishesApproved,
        answers: data.answers as Prisma.InputJsonObject,
        changedBy: "GUEST" as const,
      };
      const rsvp = await tx.rsvp.upsert({
        where: { guestId: target.id },
        create: { guestId: target.id, ...fields, submittedAt: now },
        update: fields,
      });
      await tx.rsvpHistory.create({
        data: {
          rsvpId: rsvp.id,
          status: data.status,
          peopleCount: data.peopleCount,
          snapshot: { ...data, wishesApproved } as Prisma.InputJsonObject,
          changedBy: "GUEST",
          ip,
          userAgent,
        },
      });
      await tx.guest.update({
        where: { id: target.id },
        data: {
          rsvpStatus: data.status,
          repliedAt: rsvp.submittedAt,
          // Replying proves the invitation was opened.
          ...(target.inviteStatus === "OPENED" ? {} : { inviteStatus: "OPENED" }),
          ...(target.firstOpenedAt ? {} : { firstOpenedAt: now, lastOpenedAt: now }),
        },
      });
      return rsvp;
    });

    if (previous?.wishesApproved && !wishesApproved) updateTag(weddingTag(wedding.id));
    await logActivity({
      action: previous ? "rsvp.changed" : "rsvp.submitted",
      entityType: "Rsvp",
      entityId: saved.id,
      weddingId: wedding.id,
      meta: { guestId: saved.guestId, status: data.status, peopleCount: data.peopleCount },
    });

    return { ok: true, reply: toReply(saved), newGuestCode };
  } catch (error) {
    console.error("RSVP failed", error);
    return fail("rsvp.error.generic");
  }
}
