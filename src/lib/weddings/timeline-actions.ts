"use server";

import { parseInput, runAction } from "@/lib/actions";
import { logActivity } from "@/lib/activity";
import { assertUser, assertWedding } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { isShortMapsLink, type LatLng, parseMapsUrl } from "@/lib/maps";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { type ActionResult, ActionError, fail, ok } from "@/lib/result";
import { zonedTimeToUtc } from "@/lib/time";
import { deleteEventSchema, reorderSchema, saveEventSchema } from "@/lib/validation/setup";

import { afterWeddingChange, nullIfEmpty, touchWedding } from "./setup-common";

const MAX_EVENTS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** c) Create or update one timeline event. Only one event can be the Poruwa ceremony. */
export async function saveEvent(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const parsed = parseInput(saveEventSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, eventId, values: v } = parsed.data;
    const { wedding, user } = await assertWedding(weddingId, "edit");

    const startAt = zonedTimeToUtc(v.date, v.startTime, wedding.timezone);
    let endAt = v.endTime ? zonedTimeToUtc(v.date, v.endTime, wedding.timezone) : null;
    if (endAt && endAt <= startAt) endAt = new Date(endAt.getTime() + DAY_MS); // runs past midnight

    const data = {
      titles: v.titles,
      descriptions: v.descriptions,
      startAt,
      endAt,
      place: nullIfEmpty(v.place),
      icon: v.icon,
      isPoruwa: v.isPoruwa,
    };

    const id = await db.$transaction(async (tx) => {
      if (v.isPoruwa) {
        await tx.event.updateMany({
          where: { weddingId, isPoruwa: true, ...(eventId ? { id: { not: eventId } } : {}) },
          data: { isPoruwa: false },
        });
      }
      let savedId: string;
      if (eventId) {
        const updated = await tx.event.updateMany({ where: { id: eventId, weddingId }, data });
        if (updated.count === 0)
          throw new ActionError("That event was deleted by someone else. Reload the page.");
        savedId = eventId;
      } else {
        const count = await tx.event.count({ where: { weddingId } });
        if (count >= MAX_EVENTS)
          throw new ActionError(`A timeline can have at most ${MAX_EVENTS} events.`);
        const created = await tx.event.create({ data: { ...data, weddingId, sortOrder: count } });
        savedId = created.id;
      }
      await touchWedding(tx, weddingId, user.id);
      return savedId;
    });

    await logActivity({
      action: eventId ? "event.updated" : "event.created",
      entityType: "Event",
      entityId: id,
      weddingId,
      userId: user.id,
    });
    afterWeddingChange(weddingId);
    return ok({ id });
  });
}

export async function deleteEvent(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(deleteEventSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, eventId } = parsed.data;
    const { user } = await assertWedding(weddingId, "edit");

    const deleted = await db.$transaction(async (tx) => {
      const result = await tx.event.deleteMany({ where: { id: eventId, weddingId } });
      if (result.count) await touchWedding(tx, weddingId, user.id);
      return result.count;
    });
    if (!deleted) return fail("That event was already deleted.");
    await logActivity({
      action: "event.deleted",
      entityType: "Event",
      entityId: eventId,
      weddingId,
      userId: user.id,
    });
    afterWeddingChange(weddingId);
    return ok();
  });
}

/** Save a new order. `ids` must be exactly this wedding's events. */
export async function reorderEvents(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(reorderSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, ids } = parsed.data;
    const { user } = await assertWedding(weddingId, "edit");

    const events = await db.event.findMany({ where: { weddingId }, select: { id: true } });
    const known = new Set(events.map((e) => e.id));
    if (ids.length !== known.size || !ids.every((id) => known.has(id))) {
      return fail("The timeline changed in the meantime. Reload the page and try again.");
    }
    await db.$transaction([
      ...ids.map((id, sortOrder) => db.event.update({ where: { id }, data: { sortOrder } })),
      db.wedding.update({ where: { id: weddingId }, data: { updatedById: user.id } }),
    ]);
    afterWeddingChange(weddingId);
    return ok();
  });
}

/**
 * Follow a short Google Maps link (maps.app.goo.gl) to the full URL so coordinates can be read.
 * Only Google hosts are contacted, at most 5 redirects, 5 s timeout (no open proxy / SSRF).
 */
export async function resolveMapsLink(
  url: string,
): Promise<ActionResult<{ url: string; coords: LatLng | null }>> {
  return runAction(async () => {
    const user = await assertUser();
    if (typeof url !== "string" || url.length > 500 || !isShortMapsLink(url)) {
      return fail("That is not a Google Maps short link.");
    }
    const limit = await rateLimit(RATE_LIMITS.mapsResolve, user.id);
    if (!limit.allowed) return fail("Too many lookups. Wait a few minutes.");

    let current = url;
    for (let hop = 0; hop < 5; hop++) {
      const res = await fetch(current, {
        redirect: "manual",
        signal: AbortSignal.timeout(5000),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; WeddingInvites/1.0)" },
      });
      const next = res.headers.get("location");
      if (res.status < 300 || res.status >= 400 || !next) break;
      const target = new URL(next, current);
      const host = target.hostname.replace(/^www\./, "");
      const isGoogle =
        host === "goo.gl" ||
        host.endsWith(".goo.gl") ||
        /^(?:[a-z]+\.)?google\.[a-z.]{2,6}$/.test(host);
      if (target.protocol !== "https:" || !isGoogle) break;
      current = target.toString();
      const coords = parseMapsUrl(current);
      if (coords) return ok({ url: current, coords });
    }
    return ok({ url: current, coords: parseMapsUrl(current) });
  });
}
