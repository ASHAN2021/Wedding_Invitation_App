import { z } from "zod";

export const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");
export const timeString = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a time");

const shortName = z.string().trim().min(1, "Required").max(60, "Keep it under 60 characters");

export const createWeddingSchema = z.object({
  brideName: shortName,
  groomName: shortName,
  date: dateString,
  time: timeString,
});
export type CreateWeddingInput = z.infer<typeof createWeddingSchema>;

export const weddingIdSchema = z.object({ weddingId: z.string().min(1).max(40) });

export const archiveWeddingSchema = weddingIdSchema.extend({ archived: z.boolean() });

export const DELETE_CONFIRM_WORD = "DELETE";
export const deleteWeddingSchema = weddingIdSchema.extend({
  confirm: z.literal(DELETE_CONFIRM_WORD, { error: `Type ${DELETE_CONFIRM_WORD} to confirm` }),
});
