/**
 * Language fallbacks for the guest page (Section 7.6): a missing translation falls back to the
 * wedding's default language, then to the built-in default text. Pure, unit-tested.
 */
import type { Lang } from "@/generated/prisma/enums";
import { DEFAULT_TEXTS, LANGS, type LocalizedText } from "@/lib/wedding-defaults";

import { TEXT_FIELDS, type TextField } from "./types";

type TextRow = { lang: Lang } & Partial<Record<TextField, string | null>>;

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** Enabled languages with the default first, in a stable EN, SI, TA order. */
export function orderLangs(enabled: readonly Lang[], defaultLang: Lang): Lang[] {
  return [defaultLang, ...LANGS.filter((l) => l !== defaultLang && enabled.includes(l))];
}

export function resolveTexts(
  rows: TextRow[],
  langs: readonly Lang[],
  defaultLang: Lang,
): Record<TextField, LocalizedText> {
  const byLang = new Map(rows.map((r) => [r.lang, r]));
  const fallbackRow = byLang.get(defaultLang);
  const result = {} as Record<TextField, LocalizedText>;
  for (const field of TEXT_FIELDS) {
    result[field] = {};
    for (const lang of langs) {
      const builtIn = (DEFAULT_TEXTS[lang] as Partial<Record<TextField, string>>)[field];
      result[field][lang] =
        clean(byLang.get(lang)?.[field]) || clean(fallbackRow?.[field]) || clean(builtIn);
    }
  }
  return result;
}

/** A `{ EN, SI, TA }` JSON column for the given languages, falling back to the default language. */
export function resolveLocalizedJson(
  value: unknown,
  langs: readonly Lang[],
  defaultLang: Lang,
): LocalizedText {
  const obj = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const fallback = clean(obj[defaultLang]) || LANGS.map((l) => clean(obj[l])).find(Boolean) || "";
  return Object.fromEntries(langs.map((lang) => [lang, clean(obj[lang]) || fallback]));
}

/** True when every language has the same text (rendered once instead of per language). */
export function isUniform(value: LocalizedText): boolean {
  return new Set(Object.values(value)).size <= 1;
}
