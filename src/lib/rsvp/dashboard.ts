/**
 * RSVP dashboard numbers (Section 6.6). Pure and client-safe, so it is unit-tested directly.
 * "Headcount" is the people coming on attending replies; maybes are counted apart.
 */
import type { InviteStatus, RsvpStatus, Side } from "@/generated/prisma/enums";
import { utcToZonedParts } from "@/lib/time";

export interface DashGuest {
  side: Side;
  groupName: string | null;
  maxSeats: number;
  inviteStatus: InviteStatus;
  rsvpStatus: RsvpStatus;
  /** People on the reply (0 when not attending or no reply). */
  peopleCount: number;
  mealChoice: string | null;
  answers: Record<string, unknown> | null;
  /** When the guest first replied; null without a reply. */
  repliedAt: Date | null;
}

export interface DashQuestion {
  id: string;
  type: "TEXT" | "SINGLE_CHOICE" | "YES_NO";
  optionKeys: string[];
}

export interface HeadcountRow {
  invites: number;
  /** People on attending replies. */
  headcount: number;
  /** People on "maybe" replies. */
  maybePeople: number;
}

export interface DashSummary {
  invites: number;
  seatsOffered: number;
  replied: number;
  attending: number;
  notAttending: number;
  maybe: number;
  noReply: number;
  headcount: number;
  maybePeople: number;
  openedNoReply: number;
  /** Not opened yet (sent or not). */
  notOpened: number;
  notSent: number;
  bySide: ({ side: Side } & HeadcountRow)[];
  /** Largest headcount first; `group` null = no group. */
  byGroup: ({ group: string | null } & HeadcountRow)[];
  /** One point per day (wedding time zone) from the first reply to the last. */
  overTime: { date: string; replies: number; total: number }[];
  /** Meal choices on attending and maybe replies, in the wedding's option order. */
  meals: { key: string; invites: number; people: number }[];
  questions: {
    id: string;
    type: DashQuestion["type"];
    /** Choice counts (SINGLE_CHOICE by option key; YES_NO as "yes"/"no"). */
    counts: { key: string; count: number }[];
    answered: number;
  }[];
}

const SIDES: Side[] = ["BRIDE", "GROOM", "BOTH"];
/** Longest run of days the replies chart fills in; older days are dropped. */
export const MAX_CHART_DAYS = 400;

const coming = (s: RsvpStatus) => s === "ATTENDING" || s === "MAYBE";

function addPeople(row: HeadcountRow, g: DashGuest) {
  row.invites += 1;
  if (g.rsvpStatus === "ATTENDING") row.headcount += g.peopleCount;
  if (g.rsvpStatus === "MAYBE") row.maybePeople += g.peopleCount;
}

const emptyRow = (): HeadcountRow => ({ invites: 0, headcount: 0, maybePeople: 0 });

/** "YYYY-MM-DD" plus `days`. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function summarizeRsvps(
  guests: readonly DashGuest[],
  opts: { timeZone: string; mealKeys?: readonly string[]; questions?: readonly DashQuestion[] },
): DashSummary {
  const s: DashSummary = {
    invites: guests.length,
    seatsOffered: 0,
    replied: 0,
    attending: 0,
    notAttending: 0,
    maybe: 0,
    noReply: 0,
    headcount: 0,
    maybePeople: 0,
    openedNoReply: 0,
    notOpened: 0,
    notSent: 0,
    bySide: [],
    byGroup: [],
    overTime: [],
    meals: [],
    questions: [],
  };
  const sides = new Map(SIDES.map((side) => [side, emptyRow()]));
  const groups = new Map<string | null, HeadcountRow>();
  const perDay = new Map<string, number>();
  const mealKeys = opts.mealKeys ?? [];
  const meals = new Map(mealKeys.map((k) => [k, { invites: 0, people: 0 }]));
  const questions = (opts.questions ?? []).map((q) => ({
    q,
    counts: new Map<string, number>(
      q.type === "YES_NO"
        ? [
            ["yes", 0],
            ["no", 0],
          ]
        : q.optionKeys.map((k) => [k, 0]),
    ),
    answered: 0,
  }));

  for (const g of guests) {
    s.seatsOffered += g.maxSeats;
    switch (g.rsvpStatus) {
      case "ATTENDING":
        s.attending += 1;
        s.headcount += g.peopleCount;
        break;
      case "NOT_ATTENDING":
        s.notAttending += 1;
        break;
      case "MAYBE":
        s.maybe += 1;
        s.maybePeople += g.peopleCount;
        break;
      default:
        s.noReply += 1;
        if (g.inviteStatus === "OPENED") s.openedNoReply += 1;
    }
    if (g.inviteStatus !== "OPENED") s.notOpened += 1;
    if (g.inviteStatus === "NOT_SENT") s.notSent += 1;

    addPeople(sides.get(g.side) as HeadcountRow, g);
    const group = g.groupName?.trim() || null;
    const row = groups.get(group) ?? emptyRow();
    addPeople(row, g);
    groups.set(group, row);

    if (g.rsvpStatus === "NO_REPLY") continue;
    if (g.repliedAt) {
      const day = utcToZonedParts(g.repliedAt, opts.timeZone).date;
      perDay.set(day, (perDay.get(day) ?? 0) + 1);
    }
    if (!coming(g.rsvpStatus)) continue;
    if (g.mealChoice) {
      const meal = meals.get(g.mealChoice);
      if (meal) {
        meal.invites += 1;
        meal.people += g.peopleCount;
      }
    }
    for (const entry of questions) {
      const value = g.answers?.[entry.q.id];
      if (value === undefined || value === null || value === "") continue;
      entry.answered += 1;
      const key =
        entry.q.type === "YES_NO" ? (value === true ? "yes" : value === false ? "no" : null) : null;
      const choice = entry.q.type === "SINGLE_CHOICE" && typeof value === "string" ? value : key;
      if (choice !== null && entry.counts.has(choice)) {
        entry.counts.set(choice, (entry.counts.get(choice) ?? 0) + 1);
      }
    }
  }
  s.replied = s.invites - s.noReply;

  s.bySide = SIDES.map((side) => ({ side, ...(sides.get(side) as HeadcountRow) }));
  s.byGroup = [...groups.entries()]
    .map(([group, row]) => ({ group, ...row }))
    .sort(
      (a, b) =>
        b.headcount - a.headcount ||
        b.invites - a.invites ||
        // "No group" last, then by name.
        (a.group === null ? 1 : 0) - (b.group === null ? 1 : 0) ||
        (a.group ?? "").localeCompare(b.group ?? ""),
    );

  const days = [...perDay.keys()].sort();
  if (days.length > 0) {
    const last = days[days.length - 1] as string;
    let day = days[0] as string;
    // Keep the chart readable: at most MAX_CHART_DAYS days, the replies before folded into day one.
    const earliest = addDays(last, -(MAX_CHART_DAYS - 1));
    let total = 0;
    if (day < earliest) {
      for (const d of days) if (d < earliest) total += perDay.get(d) ?? 0;
      day = earliest;
    }
    for (; day <= last; day = addDays(day, 1)) {
      const replies = perDay.get(day) ?? 0;
      total += replies;
      s.overTime.push({ date: day, replies, total });
    }
  }

  s.meals = mealKeys.map((key) => ({
    key,
    ...(meals.get(key) as { invites: number; people: number }),
  }));
  s.questions = questions.map(({ q, counts, answered }) => ({
    id: q.id,
    type: q.type,
    counts: [...counts.entries()].map(([key, count]) => ({ key, count })),
    answered,
  }));
  return s;
}
