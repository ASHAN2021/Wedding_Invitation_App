/** Small display helpers for weddings, safe to use in client and server code. */

/** "Kasun & Nethmi" (groom first, as on Sri Lankan invitations). */
export function coupleName(w: { groomShortName: string; brideShortName: string }): string {
  return `${w.groomShortName} & ${w.brideShortName}`;
}

/** First user-perceived character, upper-cased. Works for emoji and Sinhala/Tamil letters. */
export function firstLetter(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "";
  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const first = segmenter.segment(trimmed)[Symbol.iterator]().next().value?.segment ?? "";
  return first.toLocaleUpperCase();
}

/** Default wax-seal initials, e.g. "K & N". */
export function defaultSealInitials(groomName: string, brideName: string): string {
  return `${firstLetter(groomName)} & ${firstLetter(brideName)}`;
}

export const STATUS_LABEL = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
} as const;
