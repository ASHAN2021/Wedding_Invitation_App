import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

/** Record a key action for the activity log (Section 6.9). Never throws: logging must not break the action. */
export async function logActivity(entry: {
  action: string; // e.g. "wedding.created"
  entityType: string;
  entityId?: string | null;
  weddingId?: string | null;
  userId?: string | null;
  meta?: Prisma.InputJsonValue;
}): Promise<void> {
  try {
    await db.activityLog.create({ data: entry });
  } catch (error) {
    console.error("Failed to write activity log", error);
  }
}
