/** Guest labels and limits shared by the admin UI and the server. Client-safe. */
import type { InviteStatus, Lang, RsvpStatus, Side } from "@/generated/prisma/enums";

export const SIDES = ["BRIDE", "GROOM", "BOTH"] as const satisfies readonly Side[];
export const INVITE_STATUSES = [
  "NOT_SENT",
  "SENT",
  "OPENED",
] as const satisfies readonly InviteStatus[];
export const RSVP_STATUSES = [
  "NO_REPLY",
  "ATTENDING",
  "NOT_ATTENDING",
  "MAYBE",
] as const satisfies readonly RsvpStatus[];

export const SIDE_LABEL: Record<Side, string> = { BRIDE: "Bride", GROOM: "Groom", BOTH: "Both" };
export const INVITE_STATUS_LABEL: Record<InviteStatus, string> = {
  NOT_SENT: "Not sent",
  SENT: "Sent",
  OPENED: "Opened",
};
export const RSVP_STATUS_LABEL: Record<RsvpStatus, string> = {
  NO_REPLY: "No reply",
  ATTENDING: "Attending",
  NOT_ATTENDING: "Not attending",
  MAYBE: "Maybe",
};
export const LANG_LABEL: Record<Lang, string> = { EN: "English", SI: "Sinhala", TA: "Tamil" };

/** Suggestions for the free-text group field (Section 6.4). */
export const GROUP_SUGGESTIONS = [
  "Family",
  "Relatives",
  "Friends",
  "Office",
  "Neighbours",
  "School",
] as const;

export const MIN_SEATS = 1;
export const MAX_SEATS = 20;
export const MAX_GUEST_NAME = 120;
export const MAX_GROUP = 40;
export const MAX_NOTES = 1000;

/** Names may come from Excel or WhatsApp: drop control characters and collapse spaces. */
export function cleanName(value: string): string {
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
