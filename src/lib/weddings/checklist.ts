/**
 * Publish checklist (Section 6.3 j): names, date, venue, main photo, at least one event.
 * Pure and client-safe.
 */

export interface ChecklistInput {
  groomFullName: string;
  brideFullName: string;
  groomShortName: string;
  brideShortName: string;
  startAt: Date | null;
  venueName: string | null;
  hasMainPhoto: boolean;
  eventCount: number;
}

export interface ChecklistItem {
  key: "names" | "date" | "venue" | "mainPhoto" | "events";
  label: string;
  done: boolean;
  /** Setup tab that fixes it. */
  tab: string;
}

export function publishChecklist(w: ChecklistInput): ChecklistItem[] {
  const filled = (s: string | null | undefined) => Boolean(s?.trim());
  return [
    {
      key: "names",
      label: "Couple names",
      done:
        filled(w.groomFullName) &&
        filled(w.brideFullName) &&
        filled(w.groomShortName) &&
        filled(w.brideShortName),
      tab: "couple",
    },
    { key: "date", label: "Wedding date and time", done: w.startAt !== null, tab: "venue" },
    { key: "venue", label: "Venue name", done: filled(w.venueName), tab: "venue" },
    { key: "mainPhoto", label: "Main couple photo", done: w.hasMainPhoto, tab: "photos" },
    { key: "events", label: "At least one event", done: w.eventCount > 0, tab: "timeline" },
  ];
}

export const isReadyToPublish = (items: ChecklistItem[]) => items.every((i) => i.done);
