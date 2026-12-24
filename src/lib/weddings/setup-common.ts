import "server-only";

import { revalidatePath, updateTag } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { deleteStoredFile } from "@/lib/storage";
import { formatDateTime } from "@/lib/time";

import { INVITE_MISS_TAG, weddingTag } from "./cache";

/** "" → null for optional text columns. */
export const nullIfEmpty = (value: string): string | null => value.trim() || null;

/** Someone else saved this wedding after the form was loaded (Section 8.4: last save wins). */
export interface EditConflict {
  by: string;
  at: string;
}

export async function findConflict(
  wedding: { updatedAt: Date; updatedById: string | null; timezone: string },
  expectedUpdatedAt: string,
  userId: string,
): Promise<EditConflict | null> {
  if (wedding.updatedAt.toISOString() === expectedUpdatedAt) return null;
  if (!wedding.updatedById || wedding.updatedById === userId) return null;
  const other = await db.user.findUnique({
    where: { id: wedding.updatedById },
    select: { name: true },
  });
  return {
    by: other?.name ?? "another admin",
    at: formatDateTime(wedding.updatedAt, wedding.timezone),
  };
}

/** Bump updatedAt/updatedById so "Last updated by X" and conflict checks see the change. */
export function touchWedding(tx: Prisma.TransactionClient, weddingId: string, userId: string) {
  return tx.wedding.update({ where: { id: weddingId }, data: { updatedById: userId } });
}

/** Refresh admin pages and the cached public invitation after a setup change. */
export function afterWeddingChange(weddingId: string): void {
  updateTag(weddingTag(weddingId));
  // Cheap: only cached misses carry this tag, and a new link name may now match one.
  updateTag(INVITE_MISS_TAG);
  revalidatePath("/admin", "layout");
}

/**
 * Delete stored files that no row references any more. Duplicated weddings share photo and
 * music files (DECISIONS #25), so a file is only removed when its last user is gone.
 */
export async function deleteFilesIfUnused(keys: (string | null | undefined)[]): Promise<void> {
  for (const key of new Set(keys.filter((k): k is string => Boolean(k)))) {
    const [photos, weddings, tracks] = await Promise.all([
      db.photo.count({ where: { storageKey: key } }),
      db.wedding.count({ where: { musicFileKey: key } }),
      db.musicTrack.count({ where: { storageKey: key } }),
    ]);
    if (photos + weddings + tracks === 0) await deleteStoredFile(key);
  }
}
