import { z } from "zod";

import { MAX_SEATS, RSVP_STATUSES } from "@/lib/guests/labels";
import { MAX_DIETARY } from "@/lib/rsvp/limits";

const id = z.string().min(1).max(40);

/** An admin setting a guest's reply (Section 6.6 manual edit, e.g. a reply by phone). */
export const adminSetRsvpSchema = z.object({
  weddingId: id,
  guestId: id,
  status: z.enum(RSVP_STATUSES),
  peopleCount: z.number().int().min(0).max(MAX_SEATS),
  mealChoice: z.string().max(40).nullable(),
  dietaryNotes: z.string().trim().max(MAX_DIETARY, `Keep it under ${MAX_DIETARY} characters`),
  /** The reply's `updatedAt` when the dialog opened (null: no reply yet). */
  expectedUpdatedAt: z.iso.datetime().nullable(),
  /** Set after the admin has accepted a warning (more people than seats offered). */
  confirmed: z.boolean().default(false),
});
export type AdminSetRsvpInput = z.input<typeof adminSetRsvpSchema>;

export const wishApprovalSchema = z.object({ weddingId: id, guestId: id, approved: z.boolean() });
