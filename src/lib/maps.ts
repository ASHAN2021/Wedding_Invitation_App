/**
 * Google Maps helpers (Section 6.3 b). Client-safe and pure.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

const inRange = (p: LatLng) =>
  Number.isFinite(p.lat) &&
  Number.isFinite(p.lng) &&
  Math.abs(p.lat) <= 90 &&
  Math.abs(p.lng) <= 180 &&
  !(p.lat === 0 && p.lng === 0);

const pair = (a: string | undefined, b: string | undefined): LatLng | null => {
  if (a === undefined || b === undefined) return null;
  const p = { lat: Number(a), lng: Number(b) };
  return inRange(p) ? p : null;
};

const NUM = "(-?\\d{1,3}(?:\\.\\d+)?)";

/**
 * Pull coordinates out of a pasted Google Maps link. Supports the common shapes:
 * `!3d<lat>!4d<lng>` (place pin, most precise), `@<lat>,<lng>,<zoom>z` (map centre),
 * and `?q=` / `?query=` / `?ll=` / `?destination=` with "lat,lng".
 * Short links (maps.app.goo.gl) have no coordinates; resolve them on the server first.
 */
export function parseMapsUrl(raw: string): LatLng | null {
  const text = raw.trim();
  if (!text) return null;
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    // keep the raw text
  }

  const pin = decoded.match(new RegExp(`!3d${NUM}!4d${NUM}`));
  if (pin) return pair(pin[1], pin[2]);

  const at = decoded.match(new RegExp(`@${NUM},${NUM}`));
  if (at) return pair(at[1], at[2]);

  const query = decoded.match(
    new RegExp(`[?&](?:q|query|ll|destination|center)=(?:loc:)?${NUM}\\s*,\\s*${NUM}`),
  );
  if (query) return pair(query[1], query[2]);

  // Plain "6.9271, 79.8612" pasted on its own.
  const plain = decoded.match(new RegExp(`^${NUM}\\s*,\\s*${NUM}$`));
  if (plain) return pair(plain[1], plain[2]);

  return null;
}

/** Hosts whose short links we may follow on the server to find the full URL. */
export const SHORT_MAPS_HOSTS = ["maps.app.goo.gl", "goo.gl"] as const;

export function isShortMapsLink(raw: string): boolean {
  try {
    const url = new URL(raw.trim());
    return (
      url.protocol === "https:" &&
      (SHORT_MAPS_HOSTS as readonly string[]).includes(url.hostname) &&
      (url.hostname !== "goo.gl" || url.pathname.startsWith("/maps"))
    );
  } catch {
    return false;
  }
}

/** True for links that open Google Maps (used to validate the "maps link" field). */
export function isGoogleMapsUrl(raw: string): boolean {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:") return false;
    const host = url.hostname.replace(/^www\./, "");
    return (
      isShortMapsLink(raw) ||
      host === "maps.google.com" ||
      ((host === "google.com" || /^google\.[a-z.]{2,6}$/.test(host)) &&
        url.pathname.startsWith("/maps"))
    );
  } catch {
    return false;
  }
}

/** "Get directions" link: coordinates when known, otherwise the venue text. */
export function directionsUrl(opts: {
  lat?: number | null;
  lng?: number | null;
  query?: string | null;
}): string | null {
  const base = "https://www.google.com/maps/dir/?api=1&destination=";
  if (opts.lat != null && opts.lng != null) return `${base}${opts.lat},${opts.lng}`;
  if (opts.query?.trim()) return `${base}${encodeURIComponent(opts.query.trim())}`;
  return null;
}
