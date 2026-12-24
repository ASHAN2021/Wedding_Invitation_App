import { z } from "zod";

import {
  cleanName,
  INVITE_STATUSES,
  MAX_GROUP,
  MAX_GUEST_NAME,
  MAX_NOTES,
  MAX_SEATS,
  MIN_SEATS,
  RSVP_STATUSES,
  SIDES,
} from "@/lib/guests/labels";
import { normalizePhone } from "@/lib/phone";
import { LANGS } from "@/lib/wedding-defaults";

const id = z.string().min(1).max(40);

/** The add/edit guest form (Section 6.4). Phone is optional; when given it must be valid. */
export const guestValuesSchema = z.object({
  displayName: z
    .string()
    .transform(cleanName)
    .pipe(
      z
        .string()
        .min(1, "Enter the name as it should appear on the invitation")
        .max(MAX_GUEST_NAME, `Keep the name under ${MAX_GUEST_NAME} characters`),
    ),
  phone: z
    .string()
    .trim()
    .max(30, "That number is too long")
    .refine((v) => v === "" || normalizePhone(v).ok, {
      message: "Enter a valid number, e.g. 077 123 4567 or +44 7911 123456",
    }),
  side: z.enum(SIDES),
  groupName: z
    .string()
    .transform(cleanName)
    .pipe(z.string().max(MAX_GROUP, "Keep the group short")),
  maxSeats: z
    .number({ error: "Enter a number of seats" })
    .int("Whole seats only")
    .min(MIN_SEATS, `At least ${MIN_SEATS} seat`)
    .max(MAX_SEATS, `At most ${MAX_SEATS} seats`),
  /** "" = the wedding's default language. */
  lang: z.enum(["", ...LANGS]),
  notes: z.string().trim().max(MAX_NOTES, `Keep notes under ${MAX_NOTES} characters`),
});
export type GuestValuesInput = z.input<typeof guestValuesSchema>;
export type GuestValues = z.output<typeof guestValuesSchema>;

export const saveGuestSchema = z.object({
  weddingId: id,
  /** Absent when adding. */
  guestId: id.optional(),
  /** The guest's `updatedAt` when the form opened, to catch two people editing at once. */
  expectedUpdatedAt: z.iso.datetime().optional(),
  values: guestValuesSchema,
  /** Set after the admin has seen and accepted a warning (duplicate phone, seats below reply). */
  confirmed: z.boolean().default(false),
});

const guestIds = z.array(id).min(1, "Select at least one guest").max(5000);

export const deleteGuestsSchema = z.object({ weddingId: id, guestIds });

export const bulkUpdateGuestsSchema = z.object({
  weddingId: id,
  guestIds,
  changes: z
    .object({
      side: z.enum(SIDES).optional(),
      groupName: z.string().transform(cleanName).pipe(z.string().max(MAX_GROUP)).optional(),
      maxSeats: z.number().int().min(MIN_SEATS).max(MAX_SEATS).optional(),
    })
    .refine((c) => Object.values(c).some((v) => v !== undefined), "Choose something to change"),
  confirmed: z.boolean().default(false),
});

export const guestRefSchema = z.object({ weddingId: id, guestId: id });

/** List page URL parameters; anything unknown falls back to the default. */
export const GUEST_SORTS = [
  "name",
  "phone",
  "side",
  "group",
  "seats",
  "lang",
  "invite",
  "rsvp",
  "coming",
  "created",
  "replied",
] as const;
export type GuestSort = (typeof GUEST_SORTS)[number];

export const guestListParamsSchema = z.object({
  q: z.string().trim().max(100).catch(""),
  side: z.enum(SIDES).optional().catch(undefined),
  group: z.string().trim().max(MAX_GROUP).optional().catch(undefined),
  invite: z.enum(INVITE_STATUSES).optional().catch(undefined),
  rsvp: z.enum(RSVP_STATUSES).optional().catch(undefined),
  sort: z.enum(GUEST_SORTS).catch("created"),
  dir: z.enum(["asc", "desc"]).catch("asc"),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type GuestListParams = z.infer<typeof guestListParamsSchema>;
