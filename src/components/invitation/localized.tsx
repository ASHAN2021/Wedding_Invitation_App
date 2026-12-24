import type { Lang } from "@/generated/prisma/enums";
import { HTML_LANG } from "@/lib/i18n";
import { isUniform } from "@/lib/invitation/resolve";
import type { LocalizedText } from "@/lib/wedding-defaults";

/**
 * Text in every enabled language at once. CSS shows only the active language
 * (`.inv[data-lang=…]`), so switching language needs no extra data or re-render, and the page
 * stays mostly server-rendered. Identical texts render once.
 */
export function L({ v }: { v: LocalizedText }) {
  const entries = Object.entries(v) as [Lang, string][];
  if (entries.length === 0) return null;
  if (isUniform(v)) return <>{entries[0]?.[1]}</>;
  return (
    <>
      {entries.map(([lang, text]) => (
        <span key={lang} data-l={lang} lang={HTML_LANG[lang]}>
          {text}
        </span>
      ))}
    </>
  );
}

/** True when there is something to show in at least one language. */
export const hasText = (v: LocalizedText | undefined): v is LocalizedText =>
  Boolean(v && Object.values(v).some((s) => s && s.trim()));
