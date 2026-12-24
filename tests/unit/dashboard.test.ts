import { describe, expect, it } from "vitest";

import { describeActivity } from "@/lib/activity-labels";
import { answerText, type QuestionInfo } from "@/lib/rsvp/answers";
import { addDays, type DashGuest, MAX_CHART_DAYS, summarizeRsvps } from "@/lib/rsvp/dashboard";
import { csvSafe, rsvpCsv, rsvpTable, summaryTable } from "@/lib/rsvp/export";

const TZ = "Asia/Colombo";

function guest(over: Partial<DashGuest> = {}): DashGuest {
  return {
    side: "BRIDE",
    groupName: "Family",
    maxSeats: 2,
    inviteStatus: "SENT",
    rsvpStatus: "NO_REPLY",
    peopleCount: 0,
    mealChoice: null,
    answers: null,
    repliedAt: null,
    ...over,
  };
}

const GUESTS: DashGuest[] = [
  guest({
    rsvpStatus: "ATTENDING",
    peopleCount: 2,
    inviteStatus: "OPENED",
    mealChoice: "veg",
    answers: { q1: true, q2: "all" },
    // 20:00 UTC = 01:30 the next day in Colombo
    repliedAt: new Date("2027-01-01T20:00:00Z"),
  }),
  guest({
    side: "GROOM",
    groupName: "Friends",
    maxSeats: 4,
    rsvpStatus: "ATTENDING",
    peopleCount: 3,
    inviteStatus: "OPENED",
    mealChoice: "nonveg",
    answers: { q1: false, q2: "ceremony", q3: "Arriving late" },
    repliedAt: new Date("2027-01-02T05:00:00Z"),
  }),
  guest({
    side: "GROOM",
    groupName: "Friends",
    rsvpStatus: "MAYBE",
    peopleCount: 1,
    inviteStatus: "OPENED",
    mealChoice: "veg",
    repliedAt: new Date("2027-01-04T05:00:00Z"),
  }),
  guest({
    side: "BOTH",
    groupName: null,
    rsvpStatus: "NOT_ATTENDING",
    inviteStatus: "OPENED",
    // A stale meal on a "no" reply is not counted.
    mealChoice: "veg",
    repliedAt: new Date("2027-01-04T06:00:00Z"),
  }),
  guest({ inviteStatus: "OPENED" }), // opened, no reply
  guest({ inviteStatus: "NOT_SENT", groupName: "  " }),
];

const QUESTIONS: QuestionInfo[] = [
  { id: "q1", type: "YES_NO", label: "Transport?", options: [], optionKeys: [] },
  {
    id: "q2",
    type: "SINGLE_CHOICE",
    label: "Which part?",
    options: [
      { key: "ceremony", label: "Ceremony only" },
      { key: "all", label: "Everything" },
    ],
    optionKeys: ["ceremony", "all"],
  },
  { id: "q3", type: "TEXT", label: "Anything else?", options: [], optionKeys: [] },
];

describe("summarizeRsvps", () => {
  const s = summarizeRsvps(GUESTS, {
    timeZone: TZ,
    mealKeys: ["veg", "nonveg"],
    questions: QUESTIONS,
  });

  it("counts invitations, replies and people", () => {
    expect(s).toMatchObject({
      invites: 6,
      seatsOffered: 2 + 4 + 2 + 2 + 2 + 2,
      replied: 4,
      attending: 2,
      notAttending: 1,
      maybe: 1,
      noReply: 2,
      headcount: 5,
      maybePeople: 1,
      openedNoReply: 1,
      notOpened: 1,
      notSent: 1,
    });
  });

  it("splits people coming by side, maybes apart", () => {
    expect(s.bySide).toEqual([
      { side: "BRIDE", invites: 3, headcount: 2, maybePeople: 0 },
      { side: "GROOM", invites: 2, headcount: 3, maybePeople: 1 },
      { side: "BOTH", invites: 1, headcount: 0, maybePeople: 0 },
    ]);
  });

  it("groups by group name, largest headcount first, blank names as no group", () => {
    expect(s.byGroup.map((g) => [g.group, g.invites, g.headcount])).toEqual([
      ["Friends", 2, 3],
      ["Family", 2, 2],
      [null, 2, 0],
    ]);
  });

  it("counts replies per day in the wedding's time zone, filling the gaps", () => {
    expect(s.overTime).toEqual([
      { date: "2027-01-02", replies: 2, total: 2 },
      { date: "2027-01-03", replies: 0, total: 2 },
      { date: "2027-01-04", replies: 2, total: 4 },
    ]);
  });

  it("totals meals on attending and maybe replies only", () => {
    expect(s.meals).toEqual([
      { key: "veg", invites: 2, people: 3 },
      { key: "nonveg", invites: 1, people: 3 },
    ]);
  });

  it("counts answers to choice and yes/no questions", () => {
    expect(s.questions).toEqual([
      {
        id: "q1",
        type: "YES_NO",
        counts: [
          { key: "yes", count: 1 },
          { key: "no", count: 1 },
        ],
        answered: 2,
      },
      {
        id: "q2",
        type: "SINGLE_CHOICE",
        counts: [
          { key: "ceremony", count: 1 },
          { key: "all", count: 1 },
        ],
        answered: 2,
      },
      { id: "q3", type: "TEXT", counts: [], answered: 1 },
    ]);
  });

  it("handles a wedding with no guests", () => {
    const empty = summarizeRsvps([], { timeZone: TZ });
    expect(empty.invites).toBe(0);
    expect(empty.overTime).toEqual([]);
    expect(empty.byGroup).toEqual([]);
    expect(empty.bySide.every((r) => r.invites === 0)).toBe(true);
  });

  it("keeps the replies chart to a bounded number of days, folding older replies in", () => {
    const old = guest({
      rsvpStatus: "ATTENDING",
      peopleCount: 1,
      repliedAt: new Date("2025-01-01T06:00:00Z"),
    });
    const recent = guest({
      rsvpStatus: "ATTENDING",
      peopleCount: 1,
      repliedAt: new Date("2027-01-01T06:00:00Z"),
    });
    const r = summarizeRsvps([old, recent], { timeZone: TZ });
    expect(r.overTime).toHaveLength(MAX_CHART_DAYS);
    expect(r.overTime[0]).toMatchObject({
      date: addDays("2027-01-01", -(MAX_CHART_DAYS - 1)),
      total: 1,
    });
    expect(r.overTime.at(-1)).toMatchObject({ date: "2027-01-01", total: 2 });
  });
});

describe("exports", () => {
  const labels = { meals: [{ key: "veg", label: "Vegetarian" }], questions: QUESTIONS };
  const row = {
    id: "g1",
    displayName: '=HYPERLINK("http://x")',
    phoneE164: "+94771234567",
    side: "BRIDE" as const,
    groupName: "Family",
    maxSeats: 2,
    inviteStatus: "OPENED" as const,
    rsvpStatus: "ATTENDING" as const,
    peopleCount: 2,
    mealChoice: "veg",
    dietaryNotes: null,
    wishesMessage: "Congratulations! 🎉 සුබ පැතුම්",
    answers: { q1: true, q2: "all" },
    repliedAt: "2027-01-01T20:00:00.000Z",
    updatedAt: "2027-01-01T20:00:00.000Z",
    changedBy: "GUEST" as const,
  };

  it("builds the guest table with readable answers and Colombo times", () => {
    const [header, body] = rsvpTable([row], labels, TZ);
    expect(header).toContain("Meal");
    expect(header).toContain("Which part?");
    const cell = (name: string) => body?.[header?.indexOf(name) ?? -1];
    expect(cell("Meal")).toBe("Vegetarian");
    expect(cell("Transport?")).toBe("Yes");
    expect(cell("Which part?")).toBe("Everything");
    expect(cell("Replied")).toBe("2027-01-02 01:30");
    expect(cell("Coming")).toBe(2);
  });

  it("guards CSV cells against formulas but keeps phone numbers", () => {
    expect(csvSafe("=1+1")).toBe("'=1+1");
    expect(csvSafe("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvSafe("-2+3")).toBe("'-2+3");
    expect(csvSafe("+94771234567")).toBe("+94771234567");
    expect(csvSafe("+44 (20) 7946 0958")).toBe("+44 (20) 7946 0958");
    expect(csvSafe("Kasun")).toBe("Kasun");
    expect(csvSafe(3)).toBe(3);
    const csv = rsvpCsv(rsvpTable([row], labels, TZ));
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(csv).toContain("සුබ පැතුම්");
  });

  it("writes a summary with sides, groups, meals and question counts", () => {
    const s = summarizeRsvps(GUESTS, { timeZone: TZ, mealKeys: ["veg"], questions: QUESTIONS });
    const rows = summaryTable(s, labels, "Kasun & Nethmi");
    expect(rows).toContainEqual(["Headcount (people attending)", 5]);
    expect(rows).toContainEqual(["Groom", 2, 3, 1]);
    expect(rows).toContainEqual(["(no group)", 2, 0, 0]);
    expect(rows).toContainEqual(["Vegetarian", 2, 3]);
    expect(rows).toContainEqual(["Everything", 1]);
    expect(rows).toContainEqual(["Answered", 1]);
  });

  it("shows answers as text", () => {
    const [yesNo, choice, text] = QUESTIONS as [QuestionInfo, QuestionInfo, QuestionInfo];
    expect(answerText(yesNo, false)).toBe("No");
    expect(answerText(choice, "ceremony")).toBe("Ceremony only");
    expect(answerText(choice, "gone")).toBe("gone");
    expect(answerText(text, "")).toBe("");
    expect(answerText(text, undefined)).toBe("");
  });
});

describe("describeActivity", () => {
  it("describes guest replies and admin edits", () => {
    expect(
      describeActivity("rsvp.submitted", { status: "ATTENDING", peopleCount: 2 }, "Nimal", false),
    ).toBe("Nimal replied: attending, 2 people");
    expect(
      describeActivity("rsvp.changed", { status: "NOT_ATTENDING", peopleCount: 0 }, "Nimal", false),
    ).toBe("Nimal changed their reply to not attending");
    expect(
      describeActivity(
        "rsvp.changed",
        { status: "MAYBE", peopleCount: 1, byAdmin: true },
        "Nimal",
        true,
      ),
    ).toBe("Changed Nimal's reply to maybe, 1 person");
  });

  it("describes messages, guests and setup", () => {
    expect(
      describeActivity("message.sent", { kind: "REMINDER", channel: "COPY" }, "Ama", true),
    ).toBe("Sent the reminder to Ama (copied)");
    expect(
      describeActivity("guest.imported", { added: 10, skipped: 2, failed: 0 }, null, true),
    ).toBe("Imported 10 guests (2 skipped)");
    expect(describeActivity("wedding.updated", { section: "venue" }, null, true)).toBe(
      "Updated the date & venue",
    );
    expect(describeActivity("wish.approved", null, null, true)).toBe(
      "Put a guest's wish on the wishes wall",
    );
    expect(describeActivity("something.new", null, null, true)).toBe("something.new");
  });
});
