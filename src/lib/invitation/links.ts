/** URLs built for the guest page. Pure and client-safe. */
import type { Lang } from "@/generated/prisma/enums";

/** Public base URL without a trailing slash. */
export function appBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** `/i/<path>` plus the guest's code when there is one. */
export function invitePath(path: string, guestCode?: string | null): string {
  return `/i/${encodeURIComponent(path)}${guestCode ? `?g=${encodeURIComponent(guestCode)}` : ""}`;
}

/** The .ics download for the wedding (`all` adds every timeline event). */
export function icsPath(
  path: string,
  opts: { guestCode?: string | null; lang: Lang; all?: boolean },
): string {
  const params = new URLSearchParams({ lang: opts.lang });
  if (opts.guestCode) params.set("g", opts.guestCode);
  if (opts.all) params.set("all", "1");
  return `/api/calendar/${encodeURIComponent(path)}?${params.toString()}`;
}

/** Google Maps embed (no API key): the pin when known, otherwise a search for the venue. */
export function mapEmbedUrl(opts: {
  lat: number | null;
  lng: number | null;
  query: string;
}): string | null {
  const q = opts.lat != null && opts.lng != null ? `${opts.lat},${opts.lng}` : opts.query.trim();
  if (!q) return null;
  return `https://www.google.com/maps?q=${encodeURIComponent(q)}&z=16&output=embed`;
}

/** `tel:` and WhatsApp links for an E.164 number. */
export const telHref = (e164: string) => `tel:${e164}`;
export const whatsappHref = (e164: string) => `https://wa.me/${e164.replace(/\D/g, "")}`;
