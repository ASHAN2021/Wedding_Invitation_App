"use server";

import { z } from "zod";

import { parseInput, runAction } from "@/lib/actions";
import { logActivity } from "@/lib/activity";
import { assertWedding } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { type ActionResult, ActionError, ok } from "@/lib/result";
import { afterWeddingChange } from "@/lib/weddings/setup-common";

import { canEraseGuests, ERASE_CONFIRM_WORD } from "./erase-rules";

const eraseSchema = z.object({
  weddingId: z.string().min(1).max(40),
  confirm: z.literal(ERASE_CONFIRM_WORD, `Type ${ERASE_CONFIRM_WORD} to confirm`),
});

/**
 * Permanently delete every guest of a wedding with their replies, reply history and message log
 * (Section 12: personal data, removed after the event). Only once the wedding date has passed or
 * the wedding is archived. The wedding setup and the activity log (no names in it) stay.
 */
export async function eraseGuestData(input: unknown): Promise<ActionResult<{ count: number }>> {
  return runAction(async () => {
    const parsed = parseInput(eraseSchema, input);
    if (!parsed.ok) return parsed.result;
    const { wedding, user } = await assertWedding(parsed.data.weddingId, "eraseGuests");
    if (!canEraseGuests(wedding, new Date())) {
      throw new ActionError(
        "Guest data can be deleted after the wedding date, or once the wedding is archived.",
      );
    }

    // Rsvp, RsvpHistory and MessageLog rows go with their guest (onDelete: Cascade).
    const { count } = await db.guest.deleteMany({ where: { weddingId: wedding.id } });
    await logActivity({
      action: "guest.erased",
      entityType: "Wedding",
      entityId: wedding.id,
      weddingId: wedding.id,
      userId: user.id,
      meta: { count },
    });
    afterWeddingChange(wedding.id);
    return ok({ count });
  });
}
