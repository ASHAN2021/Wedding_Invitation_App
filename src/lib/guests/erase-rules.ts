/** When "Delete all guest data" is offered (Section 12: after the event). Pure, client-safe. */
export const ERASE_CONFIRM_WORD = "DELETE";

export function canEraseGuests(w: { status: string; startAt: Date }, now: Date): boolean {
  return w.status === "ARCHIVED" || now.getTime() > w.startAt.getTime();
}
