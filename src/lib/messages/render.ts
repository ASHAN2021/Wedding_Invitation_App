/**
 * Message templates (Section 6.3 i): replace `{placeholder}` tokens with values.
 * Client-safe and pure; used by the live preview now and by Send Invites in Phase 7.
 */
import { TEMPLATE_PLACEHOLDERS } from "@/lib/wedding-defaults";

export type Placeholder = (typeof TEMPLATE_PLACEHOLDERS)[number];
export type TemplateValues = Partial<Record<Placeholder, string | null | undefined>>;

const TOKEN = /\{([a-z_]+)\}/g;

/**
 * Fill a template. Known placeholders without a value become an empty string (and double spaces
 * left behind are tidied); unknown `{tokens}` are left as typed so the admin can spot typos.
 */
export function renderTemplate(body: string, values: TemplateValues): string {
  const known = new Set<string>(TEMPLATE_PLACEHOLDERS);
  return body
    .replace(TOKEN, (match, name: string) =>
      known.has(name) ? (values[name as Placeholder] ?? "").trim() : match,
    )
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +([,.!?])/g, "$1")
    .trim();
}

/** Placeholders used in a template that are not supported (shown as a warning). */
export function unknownPlaceholders(body: string): string[] {
  const known = new Set<string>(TEMPLATE_PLACEHOLDERS);
  const found = new Set<string>();
  for (const [, name] of body.matchAll(TOKEN)) if (name && !known.has(name)) found.add(name);
  return [...found];
}
