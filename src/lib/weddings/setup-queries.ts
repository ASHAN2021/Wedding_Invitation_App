import "server-only";

import type { WeddingText } from "@/generated/prisma/client";
import type { Lang } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/time";
import { LANGS } from "@/lib/wedding-defaults";

/** "Last saved by Kasun Fernando on Sat, 20 Mar 2027, 10:12 am" for the save bar. */
export async function lastSavedLabel(w: {
  updatedAt: Date;
  updatedById: string | null;
  timezone: string;
}): Promise<string> {
  const user = w.updatedById
    ? await db.user.findUnique({ where: { id: w.updatedById }, select: { name: true } })
    : null;
  const when = formatDateTime(w.updatedAt, w.timezone);
  return user ? `Last saved by ${user.name} on ${when}` : `Last saved on ${when}`;
}

/** Wedding texts keyed by language (a missing row is null). */
export async function loadTexts(weddingId: string): Promise<Record<Lang, WeddingText | null>> {
  const rows = await db.weddingText.findMany({ where: { weddingId } });
  return Object.fromEntries(
    LANGS.map((lang) => [lang, rows.find((r) => r.lang === lang) ?? null]),
  ) as Record<Lang, WeddingText | null>;
}

/** Read a per-language JSON column ({ EN, SI, TA }) into all three keys. */
export function localizedFromJson(value: unknown): Record<Lang, string> {
  const obj = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return Object.fromEntries(
    LANGS.map((lang) => [lang, typeof obj[lang] === "string" ? (obj[lang] as string) : ""]),
  ) as Record<Lang, string>;
}
