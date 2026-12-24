/**
 * RSVP rules (Section 7.4), pure and client-safe so the form and the server agree.
 * Error values are message keys from src/messages (the guest page translates them).
 */
import { z } from "zod";

import type { MessageKey } from "@/lib/i18n";
import { LANGS } from "@/lib/wedding-defaults";

import { MAX_ANSWER, MAX_DIETARY, MAX_NAME, MAX_WISHES } from "./limits";

export { MAX_ANSWER, MAX_DIETARY, MAX_NAME, MAX_WISHES };

const err = (key: MessageKey) => key;

/** Replies are accepted while published and before the deadline (or the start, if none). */
export function rsvpOpen(
  w: { status: string; deadline: Date | null; startAt: Date },
  now: Date,
): boolean {
  if (w.status !== "PUBLISHED") return false;
  return now.getTime() < (w.deadline ?? w.startAt).getTime();
}

export const REPLY_STATUSES = ["ATTENDING", "NOT_ATTENDING", "MAYBE"] as const;
export type ReplyStatus = (typeof REPLY_STATUSES)[number];

/** What the browser sends. Shape and length only; the wedding's settings are checked after. */
export const rsvpInputSchema = z.object({
  /** Wedding code or custom link name from the URL. */
  wedding: z.string().trim().min(1).max(60),
  /** The guest code from the link; null for a public reply. */
  guestCode: z.string().trim().max(20).nullable(),
  /** Only for public replies (generic link with public RSVP on). */
  guest: z
    .object({
      name: z
        .string()
        .trim()
        .min(1, err("rsvp.error.name"))
        .max(MAX_NAME, err("rsvp.error.tooLong")),
      phone: z.string().trim().min(1, err("rsvp.error.phone")).max(30, err("rsvp.error.phone")),
    })
    .nullable(),
  status: z.enum(REPLY_STATUSES, err("rsvp.error.choose")),
  peopleCount: z.number().int().min(0).max(50),
  mealChoice: z.string().max(40).nullable(),
  dietaryNotes: z.string().trim().max(MAX_DIETARY, err("rsvp.error.tooLong")),
  wishesMessage: z.string().trim().max(MAX_WISHES, err("rsvp.error.tooLong")),
  answers: z.record(
    z.string().max(40),
    z.union([z.string().trim().max(MAX_ANSWER, err("rsvp.error.tooLong")), z.boolean()]),
  ),
  lang: z.enum(LANGS),
});
export type RsvpInput = z.infer<typeof rsvpInputSchema>;

export interface RsvpQuestionRule {
  id: string;
  type: "TEXT" | "SINGLE_CHOICE" | "YES_NO";
  required: boolean;
  optionKeys: string[];
}

export interface RsvpConfig {
  allowMaybe: boolean;
  maxSeats: number;
  askMeal: boolean;
  mealKeys: string[];
  askDietary: boolean;
  askWishes: boolean;
  questions: RsvpQuestionRule[];
}

export interface CleanRsvp {
  status: ReplyStatus;
  peopleCount: number;
  mealChoice: string | null;
  dietaryNotes: string | null;
  wishesMessage: string | null;
  answers: Record<string, string | boolean>;
}

export type RsvpCheck =
  { ok: true; data: CleanRsvp } | { ok: false; fieldErrors: Record<string, MessageKey> };

/**
 * Check a reply against the wedding's RSVP settings and drop anything not asked for. Questions,
 * meal and dietary only apply to guests who are coming (or may come).
 */
export function checkRsvp(
  input: Omit<RsvpInput, "wedding" | "guestCode" | "guest" | "lang">,
  c: RsvpConfig,
): RsvpCheck {
  const errors: Record<string, MessageKey> = {};
  const coming = input.status !== "NOT_ATTENDING";

  if (input.status === "MAYBE" && !c.allowMaybe) errors.status = "rsvp.error.choose";

  let peopleCount = 0;
  if (coming) {
    if (input.peopleCount < 1 || input.peopleCount > c.maxSeats) {
      errors.peopleCount = "rsvp.error.seats";
    }
    peopleCount = input.peopleCount;
  }

  let mealChoice: string | null = null;
  if (coming && c.askMeal && c.mealKeys.length > 0) {
    if (!input.mealChoice || !c.mealKeys.includes(input.mealChoice)) {
      errors.mealChoice = "rsvp.error.choose";
    } else {
      mealChoice = input.mealChoice;
    }
  }

  const dietaryNotes = coming && c.askDietary ? input.dietaryNotes || null : null;
  const wishesMessage = c.askWishes ? input.wishesMessage || null : null;

  const answers: Record<string, string | boolean> = {};
  if (coming) {
    for (const q of c.questions) {
      const value = input.answers[q.id];
      const key = `answers.${q.id}`;
      if (q.type === "YES_NO") {
        if (typeof value === "boolean") answers[q.id] = value;
        else if (q.required) errors[key] = "rsvp.error.required";
      } else if (q.type === "SINGLE_CHOICE") {
        if (typeof value === "string" && q.optionKeys.includes(value)) answers[q.id] = value;
        else if (q.required || (typeof value === "string" && value !== "")) {
          errors[key] = "rsvp.error.required";
        }
      } else {
        if (typeof value === "string" && value) answers[q.id] = value;
        else if (q.required) errors[key] = "rsvp.error.required";
      }
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, fieldErrors: errors };
  return {
    ok: true,
    data: { status: input.status, peopleCount, mealChoice, dietaryNotes, wishesMessage, answers },
  };
}
