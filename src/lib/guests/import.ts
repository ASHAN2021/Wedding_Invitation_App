/**
 * Guest import (Section 6.4): guess which column holds what, then check each row the way the add
 * form does. Pure and client-safe, so the preview and the final import use the same rules.
 */
import type { Lang, Side } from "@/generated/prisma/enums";
import { normalizePhone } from "@/lib/phone";

import { cleanName, MAX_GROUP, MAX_GUEST_NAME, MAX_NOTES, MAX_SEATS, MIN_SEATS } from "./labels";

export const MAX_IMPORT_ROWS = 2000;
export const MAX_IMPORT_COLUMNS = 30;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export const IMPORT_FIELDS = [
  {
    key: "displayName",
    label: "Name on invitation",
    required: true,
    aliases: ["name", "display name", "guest", "guest name", "invitee", "full name", "නම", "பெயர்"],
  },
  {
    key: "phone",
    label: "WhatsApp number",
    required: false,
    aliases: [
      "phone",
      "whatsapp",
      "whatsapp number",
      "mobile",
      "mobile number",
      "phone number",
      "number",
      "contact",
      "tel",
      "telephone",
      "දුරකථන අංකය",
      "දුරකථනය",
      "தொலைபேசி",
    ],
  },
  {
    key: "side",
    label: "Side",
    required: false,
    aliases: ["side", "bride or groom", "bride/groom"],
  },
  {
    key: "groupName",
    label: "Group",
    required: false,
    aliases: ["group", "category", "relation", "relationship", "type"],
  },
  {
    key: "maxSeats",
    label: "Max seats",
    required: false,
    aliases: ["max seats", "seats", "pax", "people", "count", "guests", "number of guests"],
  },
  { key: "lang", label: "Language", required: false, aliases: ["language", "lang"] },
  {
    key: "notes",
    label: "Notes",
    required: false,
    aliases: ["notes", "note", "remarks", "remark", "comment", "comments"],
  },
] as const;

export type ImportFieldKey = (typeof IMPORT_FIELDS)[number]["key"];
/** Field → column index in the sheet. */
export type ImportMapping = Partial<Record<ImportFieldKey, number>>;

const normaliseHeader = (h: string) =>
  h
    .toLowerCase()
    .replace(/[_\-.:*()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Best guess of the mapping from the header row: exact alias first, then "contains". */
export function guessMapping(headers: string[]): ImportMapping {
  const norm = headers.map(normaliseHeader);
  const used = new Set<number>();
  const mapping: ImportMapping = {};
  for (const pass of ["exact", "contains"] as const) {
    for (const field of IMPORT_FIELDS) {
      if (mapping[field.key] !== undefined) continue;
      const index = norm.findIndex(
        (h, i) =>
          !used.has(i) &&
          h !== "" &&
          field.aliases.some((a) => (pass === "exact" ? h === a : h.includes(a))),
      );
      if (index >= 0) {
        mapping[field.key] = index;
        used.add(index);
      }
    }
  }
  return mapping;
}

const SIDE_WORDS: Record<Side, string[]> = {
  BRIDE: ["bride", "b", "bride's side", "brides side", "bride side", "මනාලිය", "மணமகள்"],
  GROOM: ["groom", "g", "groom's side", "grooms side", "groom side", "මනාලයා", "மணமகன்"],
  BOTH: ["both", "", "common", "mutual", "දෙපැත්තම", "இருவரும்"],
};

export function parseSide(value: string): Side | null {
  const v = value.trim().toLowerCase();
  for (const side of ["BRIDE", "GROOM", "BOTH"] as const) {
    if (SIDE_WORDS[side].includes(v)) return side;
  }
  return null;
}

const LANG_WORDS: Record<Lang, string[]> = {
  EN: ["en", "english", "eng", "ඉංග්‍රීසි", "ஆங்கிலம்"],
  SI: ["si", "sinhala", "sinhalese", "සිංහල", "சிங்களம்"],
  TA: ["ta", "tamil", "දෙමළ", "தமிழ்"],
};

/** "" → the wedding's default language (null); unknown → undefined (an error). */
export function parseLang(value: string): Lang | null | undefined {
  const v = value.trim().toLowerCase();
  if (!v) return null;
  for (const lang of ["EN", "SI", "TA"] as const) {
    if (LANG_WORDS[lang].includes(v)) return lang;
  }
  return undefined;
}

export interface ImportGuest {
  displayName: string;
  phoneE164: string | null;
  side: Side;
  groupName: string | null;
  maxSeats: number;
  lang: Lang | null;
  notes: string | null;
}

export interface ImportRowResult {
  /** Row number as shown in Excel (the header is row 1). */
  row: number;
  guest: ImportGuest | null;
  errors: string[];
  /** Set when the phone is already on the list, or earlier in this file. */
  duplicateOf: string | null;
}

export interface ImportCheck {
  results: ImportRowResult[];
  valid: number;
  invalid: number;
  duplicates: number;
}

/**
 * Check every data row. `existing` maps phone numbers already on the guest list to the guest's
 * name. Blank rows are dropped (they are not counted anywhere).
 */
export function checkImportRows(
  rows: string[][],
  mapping: ImportMapping,
  opts: { defaultMaxSeats: number; existing: Map<string, string> },
): ImportCheck {
  const seen = new Map<string, number>(); // phone → first row in this file
  const results: ImportRowResult[] = [];
  const cell = (row: string[], key: ImportFieldKey) => {
    const index = mapping[key];
    return index === undefined ? "" : (row[index] ?? "").trim();
  };

  rows.forEach((row, i) => {
    if (row.every((c) => !c || !c.trim())) return;
    const rowNumber = i + 2;
    const errors: string[] = [];

    const displayName = cleanName(cell(row, "displayName"));
    if (!displayName) errors.push("Name is missing");
    else if (displayName.length > MAX_GUEST_NAME) errors.push("Name is too long");

    let phoneE164: string | null = null;
    const rawPhone = cell(row, "phone");
    if (rawPhone) {
      const phone = normalizePhone(rawPhone);
      if (phone.ok) phoneE164 = phone.e164;
      else errors.push(`Phone "${rawPhone}" is not a valid number`);
    }

    const side = parseSide(cell(row, "side"));
    if (!side) errors.push(`Side "${cell(row, "side")}" should be Bride, Groom or Both`);

    const groupName = cleanName(cell(row, "groupName")) || null;
    if (groupName && groupName.length > MAX_GROUP) errors.push("Group is too long");

    const rawSeats = cell(row, "maxSeats");
    let maxSeats = opts.defaultMaxSeats;
    if (rawSeats) {
      const n = Number(rawSeats);
      if (!Number.isInteger(n) || n < MIN_SEATS || n > MAX_SEATS) {
        errors.push(
          `Seats "${rawSeats}" should be a whole number from ${MIN_SEATS} to ${MAX_SEATS}`,
        );
      } else {
        maxSeats = n;
      }
    }

    const lang = parseLang(cell(row, "lang"));
    if (lang === undefined) {
      errors.push(`Language "${cell(row, "lang")}" should be English, Sinhala or Tamil`);
    }

    const notes = cell(row, "notes").slice(0, MAX_NOTES) || null;

    let duplicateOf: string | null = null;
    if (phoneE164) {
      const existing = opts.existing.get(phoneE164);
      const earlier = seen.get(phoneE164);
      if (existing !== undefined) duplicateOf = existing;
      else if (earlier !== undefined) duplicateOf = `row ${earlier}`;
      else if (errors.length === 0) seen.set(phoneE164, rowNumber);
    }

    results.push({
      row: rowNumber,
      errors,
      duplicateOf,
      guest:
        errors.length === 0
          ? {
              displayName,
              phoneE164,
              side: side ?? "BOTH",
              groupName,
              maxSeats,
              lang: lang ?? null,
              notes,
            }
          : null,
    });
  });

  return {
    results,
    valid: results.filter((r) => r.guest && !r.duplicateOf).length,
    invalid: results.filter((r) => !r.guest).length,
    duplicates: results.filter((r) => r.guest && r.duplicateOf).length,
  };
}
