"use server";

import { revalidatePath, updateTag } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import { parseInput, runAction } from "@/lib/actions";
import { logActivity } from "@/lib/activity";
import { assertWedding } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { type ActionResult, ActionError, ok } from "@/lib/result";
import { adminSetRsvpSchema, wishApprovalSchema } from "@/lib/validation/rsvp-admin";
import { weddingTag } from "@/lib/weddings/cache";

export type AdminRsvpOutcome = { saved: true } | { saved: false; warnings: string[] };

function mealKeys(value: unknown): string[] {
  return (Array.isArray(value) ? value : [])
    .map((o) => (o && typeof o === "object" ? (o as { key?: unknown }).key : null))
    .filter((k): k is string => typeof k === "string");
}

/**
 * Set or change a guest's reply from the dashboard (Section 6.6), for example after a phone call.
 * Works after the deadline. Custom answers and the wish stay as the guest gave them. The change
 * is kept in RsvpHistory as made by this admin.
 */
export async function adminSetRsvp(input: unknown): Promise<ActionResult<AdminRsvpOutcome>> {
  return runAction(async () => {
    const parsed = parseInput(adminSetRsvpSchema, input);
    if (!parsed.ok) return parsed.result;
    const v = parsed.data;
    const { wedding, user } = await assertWedding(v.weddingId, "edit");

    const guest = await db.guest.findFirst({
      where: { id: v.guestId, weddingId: wedding.id, deletedAt: null },
      include: { rsvp: true },
    });
    if (!guest) throw new ActionError("That guest was deleted. Reload the page.");
    const previous = guest.rsvp;
    if ((previous?.updatedAt.toISOString() ?? null) !== v.expectedUpdatedAt) {
      throw new ActionError(
        "This reply changed while you were editing (the guest or another admin). Close this and open it again to see the latest.",
      );
    }

    const coming = v.status === "ATTENDING" || v.status === "MAYBE";
    if (coming && v.peopleCount < 1) {
      return {
        ok: false,
        error: "Check the highlighted fields.",
        fieldErrors: { peopleCount: ["At least 1 person when coming"] },
      };
    }
    const keys = mealKeys(wedding.mealOptions);
    const mealChoice = coming && v.mealChoice && keys.includes(v.mealChoice) ? v.mealChoice : null;
    if (coming && v.mealChoice && !mealChoice) {
      throw new ActionError("That meal option no longer exists. Reload the page.");
    }
    const peopleCount = coming ? v.peopleCount : 0;

    if (!v.confirmed && coming && peopleCount > guest.maxSeats) {
      return ok<AdminRsvpOutcome>({
        saved: false,
        warnings: [
          `${peopleCount} people is more than the ${guest.maxSeats} ${guest.maxSeats === 1 ? "seat" : "seats"} offered to ${guest.displayName}.`,
        ],
      });
    }

    const fields = {
      status: v.status,
      peopleCount,
      mealChoice,
      dietaryNotes: coming ? v.dietaryNotes || null : null,
      changedBy: "ADMIN" as const,
    };
    const now = new Date();
    await db.$transaction(async (tx) => {
      const rsvp = await tx.rsvp.upsert({
        where: { guestId: guest.id },
        // A first reply set by an admin counts as replied now.
        create: { guestId: guest.id, ...fields, submittedAt: now },
        update: fields,
      });
      await tx.rsvpHistory.create({
        data: {
          rsvpId: rsvp.id,
          status: rsvp.status,
          peopleCount: rsvp.peopleCount,
          snapshot: {
            status: rsvp.status,
            peopleCount: rsvp.peopleCount,
            mealChoice: rsvp.mealChoice,
            dietaryNotes: rsvp.dietaryNotes,
            wishesMessage: rsvp.wishesMessage,
            wishesApproved: rsvp.wishesApproved,
            answers: (rsvp.answers ?? {}) as Prisma.InputJsonValue,
          },
          changedBy: "ADMIN",
          changedByUserId: user.id,
        },
      });
      await tx.guest.update({
        where: { id: guest.id },
        data: {
          rsvpStatus: v.status,
          repliedAt: v.status === "NO_REPLY" ? null : rsvp.submittedAt,
        },
      });
    });

    await logActivity({
      action: previous ? "rsvp.changed" : "rsvp.submitted",
      entityType: "Rsvp",
      entityId: previous?.id ?? null,
      weddingId: wedding.id,
      userId: user.id,
      meta: { guestId: guest.id, status: v.status, peopleCount, byAdmin: true },
    });
    revalidatePath("/admin", "layout");
    return ok<AdminRsvpOutcome>({ saved: true });
  });
}

/** Show or hide a guest's wish on the invitation's wishes wall. */
export async function setWishApproval(
  input: unknown,
): Promise<ActionResult<{ approved: boolean }>> {
  return runAction(async () => {
    const parsed = parseInput(wishApprovalSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, guestId, approved } = parsed.data;
    const { user } = await assertWedding(weddingId, "edit");

    const { count } = await db.rsvp.updateMany({
      where: { guestId, wishesMessage: { not: null }, guest: { weddingId, deletedAt: null } },
      data: { wishesApproved: approved },
    });
    if (count === 0) throw new ActionError("That wish was removed. Reload the page.");

    await logActivity({
      action: approved ? "wish.approved" : "wish.hidden",
      entityType: "Rsvp",
      weddingId,
      userId: user.id,
      meta: { guestId },
    });
    updateTag(weddingTag(weddingId));
    revalidatePath("/admin", "layout");
    return ok({ approved });
  });
}
