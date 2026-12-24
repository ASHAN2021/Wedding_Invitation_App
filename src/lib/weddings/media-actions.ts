"use server";

import { parseInput, runAction } from "@/lib/actions";
import { logActivity } from "@/lib/activity";
import { assertWedding } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ImageError, processImage } from "@/lib/media/images";
import { MAX_GALLERY_PHOTOS, UPLOAD_LIMITS } from "@/lib/media/limits";
import { sniffMp3 } from "@/lib/media/sniff";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { type ActionResult, ActionError, fail, ok } from "@/lib/result";
import { deleteStoredFile, getStorage, type UploadTarget } from "@/lib/storage";
import { isTmpKeyFor, musicKey, photoKey, tmpUploadKey } from "@/lib/storage/keys";
import {
  deletePhotoSchema,
  finalizeMusicSchema,
  finalizePhotoSchema,
  photoCaptionSchema,
  reorderSchema,
  requestUploadSchema,
} from "@/lib/validation/setup";
import { weddingIdSchema } from "@/lib/validation/wedding";

import { afterWeddingChange, deleteFilesIfUnused, nullIfEmpty, touchWedding } from "./setup-common";

/**
 * Uploads are two steps (Section 10 "signed upload"):
 * 1. `requestUpload` checks access and returns a short-lived URL; the browser PUTs the file
 *    there directly (so a 10 MB file never has to pass through a serverless function body).
 * 2. `addPhoto` / `setUploadedMusic` read the temp file, sniff and process it, store the
 *    result under its final key and delete the temp file.
 */
export async function requestUpload(
  input: unknown,
): Promise<ActionResult<{ key: string; target: UploadTarget }>> {
  return runAction(async () => {
    const parsed = parseInput(requestUploadSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, purpose, size } = parsed.data;
    const { user } = await assertWedding(weddingId, "edit");

    if (size > UPLOAD_LIMITS[purpose]) return fail("That file is larger than 10 MB.");
    const limit = await rateLimit(RATE_LIMITS.upload, user.id);
    if (!limit.allowed) return fail("Too many uploads. Wait a few minutes and try again.");

    const key = tmpUploadKey(weddingId);
    const target = await getStorage().createUploadTarget(key, { maxBytes: UPLOAD_LIMITS[purpose] });
    return ok({ key, target });
  });
}

/** Read a temp upload for this wedding and remove it from storage. */
async function takeTmpUpload(
  weddingId: string,
  key: string,
  maxBytes: number,
): Promise<Uint8Array> {
  if (!isTmpKeyFor(key, weddingId)) throw new ActionError("Upload not found. Please try again.");
  const storage = getStorage();
  const bytes = await storage.get(key);
  await deleteStoredFile(key);
  if (!bytes) throw new ActionError("Upload not found. Please try again.");
  if (bytes.byteLength > maxBytes) throw new ActionError("That file is larger than 10 MB.");
  return bytes;
}

/** d) Store a processed photo. MAIN and COVER replace the previous one; GALLERY appends (max 20). */
export async function addPhoto(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const parsed = parseInput(finalizePhotoSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, key, type, crop } = parsed.data;
    const { user } = await assertWedding(weddingId, "edit");

    const raw = await takeTmpUpload(weddingId, key, UPLOAD_LIMITS.photo);
    if (type === "GALLERY") {
      const count = await db.photo.count({ where: { weddingId, type: "GALLERY" } });
      if (count >= MAX_GALLERY_PHOTOS)
        return fail(`The gallery can hold ${MAX_GALLERY_PHOTOS} photos.`);
    }

    let image;
    try {
      image = await processImage(raw, type, type === "MAIN" ? crop : null);
    } catch (error) {
      if (error instanceof ImageError) return fail(error.message);
      throw error;
    }

    const storage = getStorage();
    const storageKey = photoKey(weddingId);
    await storage.put(storageKey, image.data, "image/webp");

    const { photo, replaced } = await db
      .$transaction(async (tx) => {
        const replaced =
          type === "GALLERY"
            ? []
            : await tx.photo.findMany({
                where: { weddingId, type },
                select: { id: true, storageKey: true },
              });
        if (replaced.length)
          await tx.photo.deleteMany({ where: { id: { in: replaced.map((p) => p.id) } } });
        const last = await tx.photo.aggregate({
          where: { weddingId, type },
          _max: { sortOrder: true },
        });
        const photo = await tx.photo.create({
          data: {
            weddingId,
            type,
            url: storage.publicUrl(storageKey),
            storageKey,
            width: image.width,
            height: image.height,
            blurDataUrl: image.blurDataUrl,
            sortOrder: (last._max.sortOrder ?? -1) + 1,
          },
        });
        await touchWedding(tx, weddingId, user.id);
        return { photo, replaced };
      })
      .catch(async (error: unknown) => {
        await deleteStoredFile(storageKey);
        throw error;
      });
    await deleteFilesIfUnused(replaced.map((p) => p.storageKey));

    await logActivity({
      action: "photo.added",
      entityType: "Photo",
      entityId: photo.id,
      weddingId,
      userId: user.id,
      meta: { type },
    });
    afterWeddingChange(weddingId);
    return ok({ id: photo.id });
  });
}

export async function updatePhotoCaption(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(photoCaptionSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, photoId, caption } = parsed.data;
    const { user } = await assertWedding(weddingId, "edit");

    const result = await db.photo.updateMany({
      where: { id: photoId, weddingId },
      data: { caption: nullIfEmpty(caption) },
    });
    if (!result.count) return fail("That photo was deleted.");
    await db.wedding.update({ where: { id: weddingId }, data: { updatedById: user.id } });
    afterWeddingChange(weddingId);
    return ok();
  });
}

export async function reorderPhotos(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(reorderSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, ids } = parsed.data;
    const { user } = await assertWedding(weddingId, "edit");

    const gallery = await db.photo.findMany({
      where: { weddingId, type: "GALLERY" },
      select: { id: true },
    });
    const known = new Set(gallery.map((p) => p.id));
    if (ids.length !== known.size || !ids.every((id) => known.has(id))) {
      return fail("The gallery changed in the meantime. Reload the page and try again.");
    }
    await db.$transaction([
      ...ids.map((id, sortOrder) => db.photo.update({ where: { id }, data: { sortOrder } })),
      db.wedding.update({ where: { id: weddingId }, data: { updatedById: user.id } }),
    ]);
    afterWeddingChange(weddingId);
    return ok();
  });
}

export async function deletePhoto(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(deletePhotoSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, photoId } = parsed.data;
    const { user } = await assertWedding(weddingId, "edit");

    const photo = await db.photo.findFirst({ where: { id: photoId, weddingId } });
    if (!photo) return fail("That photo was already deleted.");
    await db.$transaction(async (tx) => {
      await tx.photo.delete({ where: { id: photo.id } });
      await touchWedding(tx, weddingId, user.id);
    });
    await deleteFilesIfUnused([photo.storageKey]);
    await logActivity({
      action: "photo.deleted",
      entityType: "Photo",
      entityId: photo.id,
      weddingId,
      userId: user.id,
      meta: { type: photo.type },
    });
    afterWeddingChange(weddingId);
    return ok();
  });
}

/** e) Use an uploaded MP3 as this wedding's music (replaces any previous upload). */
export async function setUploadedMusic(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(finalizeMusicSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, key, fileName } = parsed.data;
    const { wedding, user } = await assertWedding(weddingId, "edit");

    const bytes = await takeTmpUpload(weddingId, key, UPLOAD_LIMITS.music);
    if (!sniffMp3(bytes)) return fail("That file is not an MP3. Convert it to MP3 and try again.");

    const storage = getStorage();
    const storageKey = musicKey(weddingId);
    await storage.put(storageKey, bytes, "audio/mpeg");
    await db.wedding.update({
      where: { id: weddingId },
      data: {
        musicFileUrl: storage.publicUrl(storageKey),
        musicFileKey: storageKey,
        musicFileName: fileName || "music.mp3",
        musicTrackKey: null, // the upload becomes the active choice
        updatedById: user.id,
      },
    });
    await deleteFilesIfUnused([wedding.musicFileKey]);
    await logActivity({
      action: "wedding.updated",
      entityType: "Wedding",
      entityId: weddingId,
      weddingId,
      userId: user.id,
      meta: { section: "music", upload: true },
    });
    afterWeddingChange(weddingId);
    return ok();
  });
}

export async function removeUploadedMusic(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(weddingIdSchema, input);
    if (!parsed.ok) return parsed.result;
    const { wedding, user } = await assertWedding(parsed.data.weddingId, "edit");

    await db.wedding.update({
      where: { id: wedding.id },
      data: { musicFileUrl: null, musicFileKey: null, musicFileName: null, updatedById: user.id },
    });
    await deleteFilesIfUnused([wedding.musicFileKey]);
    afterWeddingChange(wedding.id);
    return ok();
  });
}
