/**
 * Time-zone helpers. Every timestamp is stored in UTC; admins enter and guests see wall-clock
 * time in the wedding's zone (Asia/Colombo by default). Uses Intl only, no extra library.
 */

export const DEFAULT_TIMEZONE = "Asia/Colombo";

/** Offset of `timeZone` from UTC at the given instant, in milliseconds (e.g. +05:30 → 19 800 000). */
export function timeZoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((p) => p.type === type)?.value);
  const wallClockAsUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  const instantSeconds = Math.floor(instant.getTime() / 1000) * 1000;
  return wallClockAsUtc - instantSeconds;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})$/;

/**
 * Convert a wall-clock date ("2027-03-20") and time ("10:12") in `timeZone` to a UTC Date.
 * Throws on malformed input (validate with Zod first).
 */
export function zonedTimeToUtc(date: string, time: string, timeZone: string): Date {
  const d = DATE_RE.exec(date);
  const t = TIME_RE.exec(time);
  if (!d || !t) throw new Error(`Invalid date/time: ${date} ${time}`);
  const asUtc = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]));
  // First guess with the offset at that moment, then correct once (only matters around DST changes).
  const firstOffset = timeZoneOffsetMs(new Date(asUtc), timeZone);
  let utc = asUtc - firstOffset;
  const secondOffset = timeZoneOffsetMs(new Date(utc), timeZone);
  if (secondOffset !== firstOffset) utc = asUtc - secondOffset;
  return new Date(utc);
}

/** Split a UTC instant into wall-clock { date: "YYYY-MM-DD", time: "HH:mm" } in `timeZone`. */
export function utcToZonedParts(instant: Date, timeZone: string): { date: string; time: string } {
  const shifted = new Date(instant.getTime() + timeZoneOffsetMs(instant, timeZone));
  const iso = shifted.toISOString(); // shifted so that the UTC fields are the wall-clock fields
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

/** Format a UTC instant in the wedding's zone, e.g. "Sat, 20 Mar 2027". */
export function formatInZone(
  instant: Date,
  timeZone: string,
  options: Intl.DateTimeFormatOptions,
  locale = "en-GB",
): string {
  return new Intl.DateTimeFormat(locale, { timeZone, ...options }).format(instant);
}

export const formatDate = (instant: Date, timeZone = DEFAULT_TIMEZONE, locale?: string): string =>
  formatInZone(
    instant,
    timeZone,
    { weekday: "short", day: "numeric", month: "short", year: "numeric" },
    locale,
  );

export const formatTime = (instant: Date, timeZone = DEFAULT_TIMEZONE, locale?: string): string =>
  formatInZone(instant, timeZone, { hour: "numeric", minute: "2-digit", hour12: true }, locale);

export const formatDateTime = (instant: Date, timeZone = DEFAULT_TIMEZONE): string =>
  `${formatDate(instant, timeZone)}, ${formatTime(instant, timeZone)}`;
