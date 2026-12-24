"use server";

import { randomBytes } from "node:crypto";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";

import { parseInput, runAction } from "@/lib/actions";
import { logActivity } from "@/lib/activity";
import { assertGlobal } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { MAX_AUDIO_BYTES } from "@/lib/media/limits";
import { sniffMp3 } from "@/lib/media/sniff";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { type ActionResult, fail, ok } from "@/lib/result";
import { deleteStoredFile, getStorage, type UploadTarget } from "@/lib/storage";
import { isTmpKeyFor, libraryMusicKey, tmpUploadKey } from "@/lib/storage/keys";
import { MUSIC_LIBRARY_TAG } from "@/lib/weddings/cache";

/** Super Admin: the built-in music library that every wedding can choose from (Section 3). */

const LIBRARY_SCOPE = "library";

const trackFields = {
  title: z.string().trim().min(1, "Required").max(80, "Keep it under 80 characters"),
  credit: z.string().trim().max(300, "Keep it under 300 characters"),
};
const addTrackSchema = z.object({ key: z.string().min(1).max(200), ...trackFields });
const updateTrackSchema = z.object({
  id: z.string().min(1).max(40),
  ...trackFields,
  isActive: z.boolean(),
});
const trackIdSchema = z.object({ id: z.string().min(1).max(40) });

function refresh() {
  updateTag(MUSIC_LIBRARY_TAG); // invitations resolve track URLs from the library
  revalidatePath("/admin", "layout");
}

export async function requestLibraryUpload(
  size: unknown,
): Promise<ActionResult<{ key: string; target: UploadTarget }>> {
  return runAction(async () => {
    const user = await assertGlobal("manageMusicLibrary");
    const parsed = parseInput(
      z.number().int().positive().max(MAX_AUDIO_BYTES, "That file is larger than 10 MB."),
      size,
    );
    if (!parsed.ok) return parsed.result;
    const limit = await rateLimit(RATE_LIMITS.upload, user.id);
    if (!limit.allowed) return fail("Too many uploads. Wait a few minutes and try again.");

    const key = tmpUploadKey(LIBRARY_SCOPE);
    const target = await getStorage().createUploadTarget(key, { maxBytes: MAX_AUDIO_BYTES });
    return ok({ key, target });
  });
}

export async function addLibraryTrack(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertGlobal("manageMusicLibrary");
    const parsed = parseInput(addTrackSchema, input);
    if (!parsed.ok) return parsed.result;
    const { key, title, credit } = parsed.data;
    if (!isTmpKeyFor(key, LIBRARY_SCOPE)) return fail("Upload not found. Please try again.");

    const storage = getStorage();
    const bytes = await storage.get(key);
    await deleteStoredFile(key);
    if (!bytes) return fail("Upload not found. Please try again.");
    if (bytes.byteLength > MAX_AUDIO_BYTES) return fail("That file is larger than 10 MB.");
    if (!sniffMp3(bytes)) return fail("That file is not an MP3.");

    const storageKey = libraryMusicKey();
    await storage.put(storageKey, bytes, "audio/mpeg");
    const last = await db.musicTrack.aggregate({ _max: { sortOrder: true } });
    const track = await db.musicTrack.create({
      data: {
        key: `custom-${randomBytes(4).toString("hex")}`,
        title,
        credit: credit || null,
        url: storage.publicUrl(storageKey),
        storageKey,
        sortOrder: (last._max.sortOrder ?? 0) + 1,
      },
    });
    await logActivity({
      action: "music.added",
      entityType: "MusicTrack",
      entityId: track.id,
      userId: user.id,
    });
    refresh();
    return ok();
  });
}

export async function updateLibraryTrack(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertGlobal("manageMusicLibrary");
    const parsed = parseInput(updateTrackSchema, input);
    if (!parsed.ok) return parsed.result;
    const { id, title, credit, isActive } = parsed.data;
    await db.musicTrack.update({
      where: { id },
      data: { title, credit: credit || null, isActive },
    });
    await logActivity({
      action: "music.updated",
      entityType: "MusicTrack",
      entityId: id,
      userId: user.id,
    });
    refresh();
    return ok();
  });
}

/** Only uploaded tracks that no wedding uses can be deleted; otherwise hide them instead. */
export async function deleteLibraryTrack(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertGlobal("manageMusicLibrary");
    const parsed = parseInput(trackIdSchema, input);
    if (!parsed.ok) return parsed.result;
    const track = await db.musicTrack.findUnique({ where: { id: parsed.data.id } });
    if (!track) return fail("That track was already deleted.");
    if (!track.storageKey) return fail("Built-in tracks cannot be deleted. Hide it instead.");
    const inUse = await db.wedding.count({ where: { musicTrackKey: track.key } });
    if (inUse) return fail(`${inUse} wedding(s) use this track. Hide it instead.`);

    await db.musicTrack.delete({ where: { id: track.id } });
    await deleteStoredFile(track.storageKey);
    await logActivity({
      action: "music.deleted",
      entityType: "MusicTrack",
      entityId: track.id,
      userId: user.id,
    });
    refresh();
    return ok();
  });
}
