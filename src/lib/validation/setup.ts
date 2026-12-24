/**
 * Zod schemas for the Wedding Setup tabs (Section 6.3), shared by the forms and the server
 * actions. Text fields stay strings here ("" = not set); the actions turn "" into null.
 */
import { z } from "zod";

import { EVENT_ICONS } from "@/lib/events";
import { isGoogleMapsUrl } from "@/lib/maps";
import { MAX_AUDIO_BYTES, MAX_IMAGE_BYTES } from "@/lib/media/limits";
import { normalizePhone } from "@/lib/phone";
import { dateString, timeString } from "@/lib/validation/wedding";
import { LANGS, SECTION_KEYS } from "@/lib/wedding-defaults";
import { HEX_COLOR, THEME_KEYS } from "@/themes";

const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters`);
const required = (max: number) => text(max).min(1, "Required");
const optionalTime = z.union([timeString, z.literal("")]);
const optionalDate = z.union([dateString, z.literal("")]);

/** One string per language: { EN, SI, TA }. */
const localized = (max: number) => z.object({ EN: text(max), SI: text(max), TA: text(max) });
export type Localized = z.infer<ReturnType<typeof localized>>;
const hasAnyLang = (v: Localized) => LANGS.some((l) => v[l].length > 0);

const optionalPhone = text(30).refine((v) => !v || normalizePhone(v).ok, {
  message: "Enter a valid phone number, e.g. 077 123 4567",
});

const key = z.string().regex(/^[a-z0-9-]{1,40}$/, "Invalid key");

/** Every section save carries the version the form was loaded from (for "updated by X" warnings). */
export const sectionEnvelope = <S extends z.ZodType>(values: S) =>
  z.object({
    weddingId: z.string().min(1).max(40),
    expectedUpdatedAt: z.iso.datetime(),
    values,
  });

// a) Couple and family ───────────────────────────────────────────────

const familyTexts = z.object({
  parentsBlessing: text(200),
  groomParents: text(200),
  brideParents: text(200),
});

export const coupleSchema = z.object({
  groomFullName: required(120),
  brideFullName: required(120),
  groomShortName: required(60),
  brideShortName: required(60),
  sealInitials: required(12),
  groomPhone: optionalPhone,
  bridePhone: optionalPhone,
  showGroomPhone: z.boolean(),
  showBridePhone: z.boolean(),
  family: z.object({ EN: familyTexts, SI: familyTexts, TA: familyTexts }),
});
export type CoupleValues = z.infer<typeof coupleSchema>;

// b) Date and venue ──────────────────────────────────────────────────

const coordinate = (limit: number, label: string) =>
  text(20).refine(
    (v) => v === "" || (Number.isFinite(Number(v)) && Math.abs(Number(v)) <= limit),
    `${label} must be a number between -${limit} and ${limit}`,
  );

export const venueSchema = z
  .object({
    date: dateString,
    startTime: timeString,
    endTime: optionalTime,
    venueName: text(120),
    hallName: text(120),
    address: text(300),
    mapsUrl: text(2000).refine((v) => !v || isGoogleMapsUrl(v), "Paste a Google Maps link"),
    latitude: coordinate(90, "Latitude"),
    longitude: coordinate(180, "Longitude"),
    dressCode: text(200),
    /** Move timeline events by the same amount when the date changes. */
    shiftEvents: z.boolean(),
  })
  .refine((v) => (v.latitude === "") === (v.longitude === ""), {
    message: "Enter both latitude and longitude, or neither",
    path: ["longitude"],
  });
export type VenueValues = z.infer<typeof venueSchema>;

// c) Event timeline ──────────────────────────────────────────────────

export const eventSchema = z.object({
  titles: localized(80).refine(hasAnyLang, { message: "Give the event a title", path: ["EN"] }),
  descriptions: localized(300),
  date: dateString,
  startTime: timeString,
  endTime: optionalTime,
  place: text(160),
  icon: z.enum(EVENT_ICONS),
  isPoruwa: z.boolean(),
});
export type EventValues = z.infer<typeof eventSchema>;

export const saveEventSchema = z.object({
  weddingId: z.string().min(1).max(40),
  eventId: z.string().max(40).optional(),
  values: eventSchema,
});
export const deleteEventSchema = z.object({
  weddingId: z.string().min(1).max(40),
  eventId: z.string().min(1).max(40),
});
export const reorderSchema = z.object({
  weddingId: z.string().min(1).max(40),
  ids: z.array(z.string().min(1).max(40)).max(60),
});

// d) Photos ──────────────────────────────────────────────────────────

const fraction = z.number().min(0).max(1);
export const cropSchema = z
  .object({ x: fraction, y: fraction, width: fraction.positive(), height: fraction.positive() })
  .refine((c) => c.x + c.width <= 1.0001 && c.y + c.height <= 1.0001, "Crop is outside the photo");

export const requestUploadSchema = z.object({
  weddingId: z.string().min(1).max(40),
  purpose: z.enum(["photo", "music"]),
  size: z.number().int().positive(),
});
export const finalizePhotoSchema = z.object({
  weddingId: z.string().min(1).max(40),
  key: z.string().min(1).max(200),
  type: z.enum(["MAIN", "COVER", "GALLERY"]),
  crop: cropSchema.nullable(),
});
export const photoCaptionSchema = z.object({
  weddingId: z.string().min(1).max(40),
  photoId: z.string().min(1).max(40),
  caption: text(140),
});
export const deletePhotoSchema = z.object({
  weddingId: z.string().min(1).max(40),
  photoId: z.string().min(1).max(40),
});
export const MAX_UPLOAD_BYTES = { photo: MAX_IMAGE_BYTES, music: MAX_AUDIO_BYTES } as const;

// e) Music ───────────────────────────────────────────────────────────

export const musicSchema = z
  .object({
    musicEnabled: z.boolean(),
    source: z.enum(["library", "upload"]),
    musicTrackKey: z.string().max(60),
    musicStartSec: z.number().int().min(0, "0 or more").max(600, "At most 600 seconds"),
    musicVolume: z.number().min(0.05).max(1),
  })
  .refine((v) => !v.musicEnabled || v.source !== "library" || v.musicTrackKey !== "", {
    message: "Choose a track",
    path: ["musicTrackKey"],
  });
export type MusicValues = z.infer<typeof musicSchema>;

export const finalizeMusicSchema = z.object({
  weddingId: z.string().min(1).max(40),
  key: z.string().min(1).max(200),
  fileName: text(200),
});

// f) Theme and design ────────────────────────────────────────────────

export const themeSchema = z.object({
  themeKey: z.enum(THEME_KEYS),
  accentColor: z.union([z.string().regex(HEX_COLOR, "Use a colour like #8a6a1f"), z.literal("")]),
  sections: z.object(
    Object.fromEntries(SECTION_KEYS.map((k) => [k, z.boolean()])) as Record<
      (typeof SECTION_KEYS)[number],
      z.ZodBoolean
    >,
  ),
});
export type ThemeValues = z.infer<typeof themeSchema>;

// g) Texts and languages ─────────────────────────────────────────────

const guestTexts = z.object({
  welcomeText: text(200),
  invitationText: text(300),
  closingNote: text(300),
  rsvpIntro: text(300),
});
export const textsSchema = z
  .object({
    defaultLang: z.enum(LANGS),
    enabledLangs: z.array(z.enum(LANGS)).min(1, "Enable at least one language"),
    texts: z.object({ EN: guestTexts, SI: guestTexts, TA: guestTexts }),
  })
  .refine((v) => v.enabledLangs.includes(v.defaultLang), {
    message: "The default language must be enabled",
    path: ["defaultLang"],
  });
export type TextsValues = z.infer<typeof textsSchema>;

// h) RSVP settings ───────────────────────────────────────────────────

const choiceOption = z.object({ key, labels: localized(80) });

export const questionSchema = z
  .object({
    id: z.string().max(40).optional(),
    type: z.enum(["TEXT", "SINGLE_CHOICE", "YES_NO"]),
    required: z.boolean(),
    labels: localized(200),
    options: z.array(choiceOption).max(10, "At most 10 choices"),
  })
  .superRefine((q, ctx) => {
    if (!hasAnyLang(q.labels)) {
      ctx.addIssue({ code: "custom", message: "Write the question", path: ["labels", "EN"] });
    }
    if (q.type === "SINGLE_CHOICE") {
      if (q.options.length < 2) {
        ctx.addIssue({ code: "custom", message: "Add at least 2 choices", path: ["options"] });
      }
      q.options.forEach((o, i) => {
        if (!hasAnyLang(o.labels)) {
          ctx.addIssue({
            code: "custom",
            message: "Name this choice",
            path: ["options", i, "labels", "EN"],
          });
        }
      });
    }
  });

export const rsvpSchema = z
  .object({
    deadlineDate: optionalDate,
    deadlineTime: optionalTime,
    allowMaybe: z.boolean(),
    defaultMaxSeats: z.number().int().min(1, "At least 1").max(20, "At most 20"),
    askWishes: z.boolean(),
    askMeal: z.boolean(),
    mealOptions: z.array(choiceOption).max(8, "At most 8 meal options"),
    askDietary: z.boolean(),
    allowPublicRsvp: z.boolean(),
    showWishesWall: z.boolean(),
    questions: z.array(questionSchema).max(10, "At most 10 questions"),
  })
  .superRefine((v, ctx) => {
    if ((v.deadlineDate === "") !== (v.deadlineTime === "")) {
      ctx.addIssue({
        code: "custom",
        message: "Set both a date and a time",
        path: ["deadlineTime"],
      });
    }
    if (v.askMeal && v.mealOptions.length < 2) {
      ctx.addIssue({
        code: "custom",
        message: "Add at least 2 meal options",
        path: ["mealOptions"],
      });
    }
    v.mealOptions.forEach((o, i) => {
      if (!hasAnyLang(o.labels)) {
        ctx.addIssue({
          code: "custom",
          message: "Name this option",
          path: ["mealOptions", i, "labels", "EN"],
        });
      }
    });
  });
export type RsvpValues = z.infer<typeof rsvpSchema>;

// i) Message templates ───────────────────────────────────────────────

export const MAX_TEMPLATE_LENGTH = 1500;
export const templatesSchema = z.object({
  INVITE: localized(MAX_TEMPLATE_LENGTH),
  REMINDER: localized(MAX_TEMPLATE_LENGTH),
  UPDATE: localized(MAX_TEMPLATE_LENGTH),
});
export type TemplatesValues = z.infer<typeof templatesSchema>;

// j) Publish ─────────────────────────────────────────────────────────

export const setStatusSchema = z.object({
  weddingId: z.string().min(1).max(40),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
});

export const CUSTOM_SLUG = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
export const slugSchema = z.object({
  weddingId: z.string().min(1).max(40),
  customSlug: z.union([
    z
      .string()
      .trim()
      .toLowerCase()
      .regex(CUSTOM_SLUG, "3–40 lowercase letters, numbers and dashes, e.g. kasun-nethmi")
      .refine((v) => !v.includes("--"), "No double dashes"),
    z.literal(""),
  ]),
});
