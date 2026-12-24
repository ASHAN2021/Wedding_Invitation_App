/** URL state of the guest list (search, filters, sort, page). Client-safe. */
export interface ListQuery {
  /** RSVP dashboard tab (kept when filtering). */
  tab?: string;
  q?: string;
  side?: string;
  group?: string;
  invite?: string;
  rsvp?: string;
  sort?: string;
  dir?: "asc" | "desc";
  page?: number;
}

export function guestListHref(pathname: string, query: ListQuery): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "" || (key === "page" && value === 1)) continue;
    params.set(key, String(value));
  }
  const s = params.toString();
  return s ? `${pathname}?${s}` : pathname;
}
