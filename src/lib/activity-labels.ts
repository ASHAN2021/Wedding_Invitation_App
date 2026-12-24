/**
 * Readable sentences for activity log entries (Section 6.9). Pure, so it is unit-tested.
 * The actor ("Kasun", "A guest") is shown apart; these describe what happened.
 */

export const ACTIVITY_FILTERS = {
  all: { label: "Everything", prefixes: [] as string[] },
  rsvp: { label: "Replies & wishes", prefixes: ["rsvp.", "wish."] },
  messages: { label: "Messages", prefixes: ["message."] },
  guests: { label: "Guests", prefixes: ["guest."] },
  setup: {
    label: "Setup & people",
    prefixes: ["wedding.", "event.", "photo.", "music.", "member."],
  },
} as const;
export type ActivityFilter = keyof typeof ACTIVITY_FILTERS;

const SECTION_LABEL: Record<string, string> = {
  couple: "couple & family",
  venue: "date & venue",
  music: "music",
  theme: "theme & sections",
  texts: "texts",
  rsvp: "RSVP settings",
  templates: "message templates",
  link: "link name",
};
const STATUS: Record<string, string> = {
  ATTENDING: "attending",
  NOT_ATTENDING: "not attending",
  MAYBE: "maybe",
  NO_REPLY: "no reply",
};
const KIND: Record<string, string> = {
  INVITE: "invitation",
  REMINDER: "reminder",
  UPDATE: "update",
};
const PHOTO: Record<string, string> = {
  MAIN: "main photo",
  COVER: "cover photo",
  GALLERY: "gallery photo",
};

type Meta = Record<string, unknown>;
const num = (v: unknown) => (typeof v === "number" ? v : 0);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function reply(meta: Meta): string {
  const status = STATUS[str(meta.status)] ?? "a reply";
  const n = num(meta.peopleCount);
  return meta.status === "ATTENDING" || meta.status === "MAYBE"
    ? `${status}, ${plural(n, "person", "people")}`
    : status;
}

/**
 * One line for an entry. `guest` is the guest's name when the entry is about one guest
 * (from meta.guestId or a Guest entity), or null when unknown.
 */
export function describeActivity(
  action: string,
  rawMeta: unknown,
  guest: string | null,
  byUser: boolean,
): string {
  const meta: Meta = rawMeta && typeof rawMeta === "object" ? (rawMeta as Meta) : {};
  const who = guest ?? "a guest";
  switch (action) {
    case "wedding.created":
      return "Created the wedding";
    case "wedding.duplicated":
      return "Created this wedding as a copy";
    case "wedding.updated": {
      const section = SECTION_LABEL[str(meta.section)];
      return section ? `Updated the ${section}` : "Updated the wedding";
    }
    case "wedding.published":
      return "Published the invitation";
    case "wedding.draft":
      return "Moved the invitation back to draft";
    case "wedding.archived":
      return "Archived the wedding";
    case "wedding.unarchived":
      return "Restored the wedding from the archive";
    case "event.created":
      return "Added a timeline event";
    case "event.updated":
      return "Edited a timeline event";
    case "event.deleted":
      return "Deleted a timeline event";
    case "photo.added":
      return `Added a ${PHOTO[str(meta.type)] ?? "photo"}`;
    case "photo.deleted":
      return `Removed a ${PHOTO[str(meta.type)] ?? "photo"}`;
    case "music.added":
    case "music.updated":
      return "Changed the music";
    case "music.deleted":
      return "Removed a music track";
    case "member.assigned":
      return "Gave someone access to this wedding";
    case "member.removed":
      return "Removed someone's access to this wedding";
    case "guest.created":
      return `Added guest ${who}`;
    case "guest.updated":
      return `Edited guest ${who}`;
    case "guest.deleted":
      return `Deleted ${plural(num(meta.count), "guest", "guests")}`;
    case "guest.bulkUpdated":
      return `Changed ${plural(num(meta.count), "guest", "guests")} at once`;
    case "guest.imported": {
      const extra = [
        num(meta.skipped) ? `${num(meta.skipped)} skipped` : "",
        num(meta.failed) ? `${num(meta.failed)} with errors` : "",
      ].filter(Boolean);
      return `Imported ${plural(num(meta.added), "guest", "guests")}${extra.length ? ` (${extra.join(", ")})` : ""}`;
    }
    case "guest.erased":
      return `Deleted all guest data (${plural(num(meta.count), "guest", "guests")})`;
    case "guest.codeRegenerated":
      return `Made a new personal link for ${who}`;
    case "message.sent": {
      const how = meta.channel === "COPY" ? " (copied)" : "";
      return `Sent the ${KIND[str(meta.kind)] ?? "message"} to ${who}${how}`;
    }
    case "message.undone":
      return `Undid the ${KIND[str(meta.kind)] ?? "message"} to ${who}`;
    case "rsvp.submitted":
      return byUser || meta.byAdmin
        ? `Entered ${who}'s reply: ${reply(meta)}`
        : `${guest ?? "A guest"} replied: ${reply(meta)}`;
    case "rsvp.changed":
      return byUser || meta.byAdmin
        ? `Changed ${who}'s reply to ${reply(meta)}`
        : `${guest ?? "A guest"} changed their reply to ${reply(meta)}`;
    case "wish.approved":
      return `Put ${who}'s wish on the wishes wall`;
    case "wish.hidden":
      return `Hid ${who}'s wish`;
    default:
      return action;
  }
}
