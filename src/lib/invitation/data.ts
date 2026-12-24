import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { isValidCode, GUEST_CODE_LENGTH } from "@/lib/codes";
import { db } from "@/lib/db";
import { EVENT_ICONS, type EventIcon } from "@/lib/events";
import { DEFAULT_SECTIONS, SECTION_KEYS, type SectionsEnabled } from "@/lib/wedding-defaults";
import { weddingTag, INVITE_MISS_TAG, MUSIC_LIBRARY_TAG } from "@/lib/weddings/cache";

import { orderLangs, resolveLocalizedJson, resolveTexts } from "./resolve";
import type { InviteChoice, InviteGuest, InvitePhoto, InviteReply, InviteWedding } from "./types";

/** The wishes wall shows the newest approved wishes. */
const MAX_WALL_WISHES = 30;

/**
 * Loaders for the guest page (Section 13). The wedding is cached per code and tagged with the
 * wedding's id, so every admin save (afterWeddingChange → updateTag) refreshes it; the guest is
 * looked up on each request with the guest code.
 */

function sectionsFrom(value: unknown): SectionsEnabled {
  const obj = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return Object.fromEntries(
    SECTION_KEYS.map((k) => [k, typeof obj[k] === "boolean" ? obj[k] : DEFAULT_SECTIONS[k]]),
  ) as SectionsEnabled;
}

const isEventIcon = (value: string): value is EventIcon =>
  (EVENT_ICONS as readonly string[]).includes(value);

async function loadWedding(
  where: { id: string } | { code: string },
): Promise<InviteWedding | null> {
  const w = await db.wedding.findFirst({
    where:
      "id" in where
        ? { id: where.id, deletedAt: null }
        : { deletedAt: null, OR: [{ weddingCode: where.code }, { customSlug: where.code }] },
    include: {
      texts: true,
      events: { orderBy: [{ sortOrder: "asc" }, { startAt: "asc" }] },
      photos: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      questions: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
    },
  });
  if (!w) return null;

  const wishes = w.showWishesWall
    ? await db.rsvp.findMany({
        where: {
          wishesApproved: true,
          wishesMessage: { not: null },
          guest: { weddingId: w.id, deletedAt: null },
        },
        select: { wishesMessage: true, guest: { select: { displayName: true } } },
        orderBy: { submittedAt: "desc" },
        take: MAX_WALL_WISHES,
      })
    : [];

  let music: InviteWedding["music"] = null;
  if (w.musicEnabled) {
    let url = w.musicFileUrl;
    if (w.musicTrackKey) {
      const track = await db.musicTrack.findFirst({
        where: { key: w.musicTrackKey, isActive: true },
        select: { url: true },
      });
      url = track?.url ?? null;
    }
    if (url) music = { url, startSec: w.musicStartSec, volume: w.musicVolume };
  }

  const langs = orderLangs(w.enabledLangs, w.defaultLang);
  const photo = (p: (typeof w.photos)[number]): InvitePhoto => ({
    url: p.url,
    width: p.width,
    height: p.height,
    blurDataUrl: p.blurDataUrl,
    caption: p.caption,
    storageKey: p.storageKey,
  });
  const choices = (value: unknown): InviteChoice[] =>
    (Array.isArray(value) ? value : [])
      .filter(
        (o): o is { key: string; labels: unknown } =>
          Boolean(o) && typeof o === "object" && typeof (o as { key?: unknown }).key === "string",
      )
      .map((o) => ({ key: o.key, label: resolveLocalizedJson(o.labels, langs, w.defaultLang) }));
  const main = w.photos.find((p) => p.type === "MAIN");
  const cover = w.photos.find((p) => p.type === "COVER");

  return {
    id: w.id,
    weddingCode: w.weddingCode,
    path: w.customSlug ?? w.weddingCode,
    status: w.status,
    groomShortName: w.groomShortName,
    brideShortName: w.brideShortName,
    groomFullName: w.groomFullName,
    brideFullName: w.brideFullName,
    sealInitials: w.sealInitials,
    bridePhone: w.showBridePhone ? w.bridePhone : null,
    groomPhone: w.showGroomPhone ? w.groomPhone : null,
    startAt: w.startAt,
    endAt: w.endAt,
    timezone: w.timezone,
    venueName: w.venueName,
    hallName: w.hallName,
    address: w.address,
    latitude: w.latitude,
    longitude: w.longitude,
    dressCode: w.dressCode?.trim() || null,
    themeKey: w.themeKey,
    accentColor: w.accentColor,
    sections: sectionsFrom(w.sectionsEnabled),
    music,
    defaultLang: w.defaultLang,
    langs,
    rsvp: {
      deadline: w.rsvpDeadline,
      allowMaybe: w.allowMaybe,
      allowPublicRsvp: w.allowPublicRsvp,
      defaultMaxSeats: w.defaultMaxSeats,
      askMeal: w.askMeal,
      mealOptions: choices(w.mealOptions),
      askDietary: w.askDietary,
      askWishes: w.askWishes,
      questions: w.questions.map((q) => ({
        id: q.id,
        type: q.type,
        required: q.required,
        label: resolveLocalizedJson(q.labels, langs, w.defaultLang),
        options: choices(q.options),
      })),
    },
    wishes: wishes.map((r) => ({ name: r.guest.displayName, message: r.wishesMessage ?? "" })),
    texts: resolveTexts(w.texts, langs, w.defaultLang),
    events: w.events.map((e) => ({
      id: e.id,
      isPoruwa: e.isPoruwa,
      icon: isEventIcon(e.icon) ? e.icon : "rings",
      startAt: e.startAt,
      endAt: e.endAt,
      place: e.place?.trim() || null,
      title: resolveLocalizedJson(e.titles, langs, w.defaultLang),
      description: resolveLocalizedJson(e.descriptions, langs, w.defaultLang),
    })),
    mainPhoto: main ? photo(main) : null,
    coverPhoto: cover ? photo(cover) : null,
    gallery: w.photos.filter((p) => p.type === "GALLERY").map(photo),
    updatedAt: w.updatedAt,
  };
}

/** The wedding behind `/i/<code>` (code or custom link name), any status. */
export async function getInviteWedding(code: string): Promise<InviteWedding | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(MUSIC_LIBRARY_TAG);
  const wedding = await loadWedding({ code: code.toLowerCase() });
  // A miss is cached too, under a tag that wedding creation and link changes clear.
  cacheTag(wedding ? weddingTag(wedding.id) : INVITE_MISS_TAG);
  return wedding;
}

/** The same data by id, for the admin preview (which also shows drafts). */
export async function getInviteWeddingById(id: string): Promise<InviteWedding | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(weddingTag(id), MUSIC_LIBRARY_TAG);
  return loadWedding({ id });
}

/** The guest for `?g=<code>`, or null when the code is missing, malformed or not this wedding's. */
export async function getInviteGuest(
  weddingId: string,
  guestCode: unknown,
): Promise<InviteGuest | null> {
  if (!isValidCode(guestCode, GUEST_CODE_LENGTH)) return null;
  const guest = await db.guest.findFirst({
    where: { guestCode, weddingId, deletedAt: null },
    select: {
      id: true,
      guestCode: true,
      displayName: true,
      maxSeats: true,
      lang: true,
      rsvp: {
        select: {
          status: true,
          peopleCount: true,
          mealChoice: true,
          dietaryNotes: true,
          wishesMessage: true,
          answers: true,
        },
      },
    },
  });
  if (!guest) return null;
  const { guestCode: code, rsvp, ...rest } = guest;
  return { ...rest, code, rsvp: rsvp ? toReply(rsvp) : null };
}

/** Answers are stored as JSON; keep only string and boolean values. */
export function toReply(r: Omit<InviteReply, "answers"> & { answers: unknown }): InviteReply {
  const answers: Record<string, string | boolean> = {};
  if (r.answers && typeof r.answers === "object" && !Array.isArray(r.answers)) {
    for (const [k, v] of Object.entries(r.answers)) {
      if (typeof v === "string" || typeof v === "boolean") answers[k] = v;
    }
  }
  return { ...r, answers };
}
