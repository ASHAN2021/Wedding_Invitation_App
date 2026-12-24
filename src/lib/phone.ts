/**
 * Phone numbers (Section 6.4): normalise to E.164 with Sri Lanka (+94) as the default country.
 * Accepts 0771234567, 771234567, +94771234567, "94 77 123 4567" and foreign numbers written
 * with their country code ("+44 7911 123456", "0044 7911 123456").
 *
 * Client-safe: used by forms for instant feedback and by server actions for the real check.
 */
import { type CountryCode, parsePhoneNumberFromString } from "libphonenumber-js/min";

export const DEFAULT_COUNTRY: CountryCode = "LK";
const DEFAULT_CALLING_CODE = "94";

export type PhoneResult = { ok: true; e164: string } | { ok: false; error: string };

export const INVALID_PHONE = "Enter a valid phone number, e.g. 077 123 4567 or +44 7911 123456";

export function normalizePhone(raw: string, country: CountryCode = DEFAULT_COUNTRY): PhoneResult {
  let input = raw.trim();
  if (!input) return { ok: false, error: "Enter a phone number" };
  // Only digits, spaces, dashes, dots, brackets and one leading plus are allowed.
  if (!/^\+?[\d\s\-().]+$/.test(input)) return { ok: false, error: INVALID_PHONE };

  input = input.replace(/[\s\-().]/g, "");
  if (input.startsWith("00")) input = `+${input.slice(2)}`; // international prefix
  // "94771234567" (country code without "+") for the default country.
  if (
    !input.startsWith("+") &&
    country === DEFAULT_COUNTRY &&
    input.startsWith(DEFAULT_CALLING_CODE) &&
    input.length === 11
  ) {
    input = `+${input}`;
  }

  const parsed = parsePhoneNumberFromString(input, country);
  if (!parsed || !parsed.isValid()) return { ok: false, error: INVALID_PHONE };
  return { ok: true, e164: parsed.number };
}

/** Pretty form for display, e.g. "+94 77 123 4567". Falls back to the input. */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return "";
  return parsePhoneNumberFromString(e164)?.formatInternational() ?? e164;
}
