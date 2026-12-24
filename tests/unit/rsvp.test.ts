import { describe, expect, it } from "vitest";

import { isBot } from "@/lib/bots";
import { checkRsvp, type RsvpConfig, rsvpInputSchema, rsvpOpen } from "@/lib/rsvp/rules";

const config: RsvpConfig = {
  allowMaybe: true,
  maxSeats: 4,
  askMeal: true,
  mealKeys: ["veg", "nonveg"],
  askDietary: true,
  askWishes: true,
  questions: [
    { id: "q1", type: "YES_NO", required: true, optionKeys: [] },
    { id: "q2", type: "SINGLE_CHOICE", required: false, optionKeys: ["a", "b"] },
    { id: "q3", type: "TEXT", required: false, optionKeys: [] },
  ],
};

const base = {
  status: "ATTENDING" as const,
  peopleCount: 2,
  mealChoice: "veg",
  dietaryNotes: "No nuts",
  wishesMessage: "Congratulations!",
  answers: { q1: true, q2: "a", q3: "" } as Record<string, string | boolean>,
};

describe("rsvpOpen", () => {
  const startAt = new Date("2027-03-15T04:00:00Z");
  const deadline = new Date("2027-03-01T18:29:00Z");
  it("is open before the deadline when published", () => {
    expect(rsvpOpen({ status: "PUBLISHED", deadline, startAt }, new Date("2027-02-01"))).toBe(true);
  });
  it("closes at the deadline", () => {
    expect(rsvpOpen({ status: "PUBLISHED", deadline, startAt }, deadline)).toBe(false);
  });
  it("falls back to the wedding start without a deadline", () => {
    expect(rsvpOpen({ status: "PUBLISHED", deadline: null, startAt }, new Date("2027-03-10"))).toBe(
      true,
    );
    expect(rsvpOpen({ status: "PUBLISHED", deadline: null, startAt }, startAt)).toBe(false);
  });
  it("is closed for drafts and archived weddings", () => {
    const now = new Date("2027-01-01");
    expect(rsvpOpen({ status: "DRAFT", deadline, startAt }, now)).toBe(false);
    expect(rsvpOpen({ status: "ARCHIVED", deadline, startAt }, now)).toBe(false);
  });
});

describe("checkRsvp", () => {
  it("accepts a full attending reply and drops empty answers", () => {
    const r = checkRsvp(base, config);
    expect(r).toEqual({
      ok: true,
      data: {
        status: "ATTENDING",
        peopleCount: 2,
        mealChoice: "veg",
        dietaryNotes: "No nuts",
        wishesMessage: "Congratulations!",
        answers: { q1: true, q2: "a" },
      },
    });
  });

  it("limits people to 1..max seats when coming", () => {
    expect(checkRsvp({ ...base, peopleCount: 5 }, config)).toMatchObject({
      ok: false,
      fieldErrors: { peopleCount: "rsvp.error.seats" },
    });
    expect(checkRsvp({ ...base, peopleCount: 0 }, config)).toMatchObject({ ok: false });
  });

  it("clears details when declining but keeps wishes", () => {
    const r = checkRsvp(
      { ...base, status: "NOT_ATTENDING", mealChoice: null, answers: {} },
      config,
    );
    expect(r).toEqual({
      ok: true,
      data: {
        status: "NOT_ATTENDING",
        peopleCount: 0,
        mealChoice: null,
        dietaryNotes: null,
        wishesMessage: "Congratulations!",
        answers: {},
      },
    });
  });

  it("refuses maybe when it is turned off", () => {
    expect(checkRsvp({ ...base, status: "MAYBE" }, { ...config, allowMaybe: false })).toMatchObject(
      {
        ok: false,
        fieldErrors: { status: "rsvp.error.choose" },
      },
    );
  });

  it("requires a known meal when meals are asked", () => {
    expect(checkRsvp({ ...base, mealChoice: null }, config)).toMatchObject({
      fieldErrors: { mealChoice: "rsvp.error.choose" },
    });
    expect(checkRsvp({ ...base, mealChoice: "fish" }, config)).toMatchObject({ ok: false });
    const noMeal = checkRsvp({ ...base, mealChoice: "fish" }, { ...config, askMeal: false });
    expect(noMeal).toMatchObject({ ok: true, data: { mealChoice: null } });
  });

  it("checks required and choice questions", () => {
    expect(checkRsvp({ ...base, answers: { q2: "z" } }, config)).toMatchObject({
      ok: false,
      fieldErrors: { "answers.q1": "rsvp.error.required", "answers.q2": "rsvp.error.required" },
    });
  });

  it("ignores fields the wedding does not ask for", () => {
    const r = checkRsvp(base, { ...config, askDietary: false, askWishes: false, questions: [] });
    expect(r).toMatchObject({
      ok: true,
      data: { dietaryNotes: null, wishesMessage: null, answers: {} },
    });
  });
});

describe("rsvpInputSchema", () => {
  const input = { wedding: "demo2027", guestCode: "abc", guest: null, lang: "EN", ...base };
  it("rejects wishes over 500 characters", () => {
    const r = rsvpInputSchema.safeParse({ ...input, wishesMessage: "x".repeat(501) });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("rsvp.error.tooLong");
  });
  it("rejects an unknown status", () => {
    expect(rsvpInputSchema.safeParse({ ...input, status: "NO_REPLY" }).success).toBe(false);
  });
  it("requires a name for public replies", () => {
    const r = rsvpInputSchema.safeParse({ ...input, guest: { name: " ", phone: "0771234567" } });
    expect(r.error?.issues[0]?.message).toBe("rsvp.error.name");
  });
});

describe("isBot", () => {
  it.each([
    "WhatsApp/2.23.20.0 A",
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "TelegramBot (like TwitterBot)",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Slackbot-LinkExpanding 1.0",
    "Mozilla/5.0 (compatible; Discordbot/2.0)",
  ])("flags %s", (ua) => expect(isBot(ua)).toBe(true));

  it("treats a missing user agent as a bot", () => {
    expect(isBot(null)).toBe(true);
    expect(isBot("")).toBe(true);
  });

  it.each([
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 [FBAN/FB4A;FBAV/450.0]",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  ])("lets people through: %s", (ua) => expect(isBot(ua)).toBe(false));
});
