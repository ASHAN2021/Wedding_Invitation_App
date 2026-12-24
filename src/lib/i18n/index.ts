/**
 * Guest-page UI strings (Section 7.6). Fixed strings live in src/messages/*.json; wedding texts
 * come from the database. Client-safe and dependency-free.
 *
 * The guest page renders every enabled language at once (see components/invitation/localized.tsx),
 * so most helpers here return a `LocalizedText` ({ EN, SI, TA }) rather than one string.
 */
import type { Lang } from "@/generated/prisma/enums";
import en from "@/messages/en.json";
import si from "@/messages/si.json";
import ta from "@/messages/ta.json";
import type { LocalizedText } from "@/lib/wedding-defaults";

export type MessageKey = keyof typeof en;
type Dictionary = Record<MessageKey, string>;

// `satisfies` makes a key missing from si/ta a type error.
export const MESSAGES: Record<Lang, Dictionary> = {
  EN: en,
  SI: si satisfies Dictionary,
  TA: ta satisfies Dictionary,
};

/** Intl locale per language (dates, numbers). */
export const LOCALE: Record<Lang, string> = { EN: "en-GB", SI: "si-LK", TA: "ta-LK" };
/** Value for the HTML `lang` attribute. */
export const HTML_LANG: Record<Lang, string> = { EN: "en", SI: "si", TA: "ta" };
/** Labels for the language switch, each written in its own script. */
export const LANG_NATIVE: Record<Lang, string> = { EN: "EN", SI: "සිං", TA: "த" };
export const LANG_NAME: Record<Lang, string> = { EN: "English", SI: "සිංහල", TA: "தமிழ்" };

/** Sample guest used by previews. */
export const SAMPLE_GUEST_NAME: Record<Lang, string> = {
  EN: "Nimal & family",
  SI: "නිමල් සහ පවුල",
  TA: "நிமல் குடும்பத்தினர்",
};

export type MessageVars = Record<string, string | number | LocalizedText>;

const TOKEN = /\{([a-zA-Z_]+)\}/g;

/** One string in one language. Unknown `{tokens}` are left as written. */
export function translate(lang: Lang, key: MessageKey, vars: MessageVars = {}): string {
  return MESSAGES[lang][key].replace(TOKEN, (match, name: string) => {
    const value = vars[name];
    if (value === undefined) return match;
    if (typeof value === "object") return value[lang] ?? "";
    return String(value);
  });
}

/** Pick `<base>_one` or `<base>_other` for `count` in `lang`. */
export function pluralKey(lang: Lang, base: "rsvp.seats" | "rsvp.people", count: number) {
  const rule = new Intl.PluralRules(LOCALE[lang]).select(count);
  return (rule === "one" ? `${base}_one` : `${base}_other`) satisfies MessageKey;
}

/** A translator bound to the languages a wedding offers: `t(key)` gives `{ EN, SI, … }`. */
export function makeTranslator(langs: readonly Lang[]) {
  const t = (key: MessageKey, vars?: MessageVars): LocalizedText =>
    Object.fromEntries(langs.map((lang) => [lang, translate(lang, key, vars)]));
  /** Per-language plural message, e.g. "2 seats". */
  const plural = (base: "rsvp.seats" | "rsvp.people", count: number): LocalizedText =>
    Object.fromEntries(
      langs.map((lang) => [lang, translate(lang, pluralKey(lang, base, count), { count })]),
    );
  /** Same value in every language (keeps call sites uniform). */
  const same = (value: string): LocalizedText =>
    Object.fromEntries(langs.map((lang) => [lang, value]));
  /** Build a per-language value with a function. */
  const each = (fn: (lang: Lang) => string): LocalizedText =>
    Object.fromEntries(langs.map((lang) => [lang, fn(lang)]));
  return { t, plural, same, each, langs };
}

export type Translator = ReturnType<typeof makeTranslator>;

/** The value for `lang`, falling back to the first non-empty one. */
export function pick(value: LocalizedText, lang: Lang): string {
  return value[lang] || Object.values(value).find(Boolean) || "";
}
