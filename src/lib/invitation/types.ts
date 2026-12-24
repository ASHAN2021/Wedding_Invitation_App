/**
 * The data the guest page renders. Only what the page needs: no other guests, no admin data,
 * and phone numbers only when the couple chose to show them (Section 12). Client-safe.
 */
import type { Lang, RsvpStatus, WeddingStatus } from "@/generated/prisma/enums";
import type { EventIcon } from "@/lib/events";
import type { LocalizedText, SectionsEnabled } from "@/lib/wedding-defaults";

export interface InvitePhoto {
  url: string;
  width: number;
  height: number;
  blurDataUrl: string | null;
  caption: string | null;
  /** Storage key, used to read the bytes for the link-preview image. */
  storageKey: string | null;
}

export interface InviteEvent {
  id: string;
  isPoruwa: boolean;
  icon: EventIcon;
  startAt: Date;
  endAt: Date | null;
  place: string | null;
  title: LocalizedText;
  description: LocalizedText;
}

export const TEXT_FIELDS = [
  "welcomeText",
  "invitationText",
  "parentsBlessing",
  "brideParents",
  "groomParents",
  "closingNote",
  "rsvpIntro",
] as const;
export type TextField = (typeof TEXT_FIELDS)[number];

export interface InviteWedding {
  id: string;
  weddingCode: string;
  /** Path segment used in links: the custom link name when set, else the code. */
  path: string;
  status: WeddingStatus;
  groomShortName: string;
  brideShortName: string;
  groomFullName: string;
  brideFullName: string;
  sealInitials: string;
  /** Null unless set and shown. */
  bridePhone: string | null;
  groomPhone: string | null;
  startAt: Date;
  endAt: Date | null;
  timezone: string;
  venueName: string | null;
  hallName: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  dressCode: string | null;
  themeKey: string;
  accentColor: string | null;
  sections: SectionsEnabled;
  music: { url: string; startSec: number; volume: number } | null;
  defaultLang: Lang;
  /** Enabled languages, default first. */
  langs: Lang[];
  rsvp: {
    deadline: Date | null;
    allowMaybe: boolean;
    allowPublicRsvp: boolean;
    defaultMaxSeats: number;
    askMeal: boolean;
    mealOptions: InviteChoice[];
    askDietary: boolean;
    askWishes: boolean;
    questions: InviteQuestion[];
  };
  /** Approved wishes for the wishes wall (empty unless the wall is on). */
  wishes: { name: string; message: string }[];
  /** Each text in every enabled language, already resolved with fallbacks. */
  texts: Record<TextField, LocalizedText>;
  events: InviteEvent[];
  mainPhoto: InvitePhoto | null;
  coverPhoto: InvitePhoto | null;
  gallery: InvitePhoto[];
  updatedAt: Date;
}

export interface InviteChoice {
  key: string;
  label: LocalizedText;
}

export interface InviteQuestion {
  id: string;
  type: "TEXT" | "SINGLE_CHOICE" | "YES_NO";
  required: boolean;
  label: LocalizedText;
  options: InviteChoice[];
}

/** A guest's current reply, as the form shows it. */
export interface InviteReply {
  status: RsvpStatus;
  peopleCount: number;
  mealChoice: string | null;
  dietaryNotes: string | null;
  wishesMessage: string | null;
  answers: Record<string, string | boolean>;
}

export interface InviteGuest {
  /** Null for the preview's sample guest. */
  id: string | null;
  /** The guest code from the link (null for generic and sample guests). */
  code: string | null;
  displayName: string;
  maxSeats: number;
  lang: Lang | null;
  rsvp: InviteReply | null;
}

/** "live" is a guest's visit; "preview" is an admin looking at it (nothing is recorded). */
export type InviteMode = "live" | "preview";
