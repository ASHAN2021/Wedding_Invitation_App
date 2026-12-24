import { describe, expect, it } from "vitest";

import {
  buildIcs,
  eventEnd,
  foldLine,
  googleCalendarUrl,
  icsDate,
  icsEscape,
  icsFileName,
} from "@/lib/calendar";
import { makeTranslator, MESSAGES, pick, pluralKey, translate } from "@/lib/i18n";
import { countdownState } from "@/lib/invitation/countdown";
import { icsPath, invitePath, mapEmbedUrl, whatsappHref } from "@/lib/invitation/links";
import {
  isUniform,
  orderLangs,
  resolveLocalizedJson,
  resolveTexts,
} from "@/lib/invitation/resolve";
import { DEFAULT_TEXTS } from "@/lib/wedding-defaults";

const START = new Date("2027-03-20T04:00:00Z"); // 9:30 am in Colombo (+05:30)

describe("calendar", () => {
  it("formats UTC dates for iCalendar and Google", () => {
    expect(icsDate(START)).toBe("20270320T040000Z");
  });

  it("defaults the end to four hours after the start", () => {
    expect(eventEnd(START, null).toISOString()).toBe("2027-03-20T08:00:00.000Z");
    const end = new Date("2027-03-20T10:30:00Z");
    expect(eventEnd(START, end)).toBe(end);
    // An end before the start is ignored.
    expect(eventEnd(START, new Date("2027-03-19T00:00:00Z"), 1).toISOString()).toBe(
      "2027-03-20T05:00:00.000Z",
    );
  });

  it("escapes text values", () => {
    expect(icsEscape("A, B; C\\D\nE")).toBe("A\\, B\\; C\\\\D\\nE");
  });

  it("folds long lines at 75 octets without splitting UTF-8 characters", () => {
    const line = `SUMMARY:${"විවාහ මංගල්‍යය ".repeat(8)}`;
    const folded = foldLine(line);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(parts.map((p, i) => (i === 0 ? p : p.slice(1))).join("")).toBe(line);
    expect(foldLine("SHORT:line")).toBe("SHORT:line");
  });

  it("builds a valid calendar with a one-day reminder", () => {
    const ics = buildIcs(
      [
        {
          uid: "wedding-1@example.com",
          title: "Wedding of Kasun & Nethmi",
          start: START,
          end: eventEnd(START, null),
          description: "See you there",
          location: "Lotus Hotel, Colombo",
          geo: { lat: 6.9, lng: 79.85 },
          url: "https://example.com/i/abc",
        },
      ],
      new Date("2026-12-23T00:00:00Z"),
    );
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20270320T040000Z");
    expect(ics).toContain("DTEND:20270320T080000Z");
    expect(ics).toContain("LOCATION:Lotus Hotel\\, Colombo");
    expect(ics).toContain("GEO:6.900000;79.850000");
    expect(ics).toContain("TRIGGER:-P1D");
    expect(ics).toContain("UID:wedding-1@example.com");
    expect(ics.split("BEGIN:VEVENT").length).toBe(2);
  });

  it("builds a Google Calendar link", () => {
    const url = new URL(
      googleCalendarUrl(
        { title: "Wedding", start: START, end: eventEnd(START, null), location: "Lotus" },
        "Asia/Colombo",
      ),
    );
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("dates")).toBe("20270320T040000Z/20270320T080000Z");
    expect(url.searchParams.get("ctz")).toBe("Asia/Colombo");
    expect(url.searchParams.get("location")).toBe("Lotus");
  });

  it("makes safe ASCII file names", () => {
    expect(icsFileName("Kasun & Nethmi")).toBe("kasun-nethmi-wedding.ics");
    expect(icsFileName("කසුන් & නෙත්මි")).toBe("wedding-wedding.ics");
  });
});

describe("countdown", () => {
  it("counts down to the start", () => {
    const now = new Date(START.getTime() - (2 * 86_400 + 3 * 3600 + 4 * 60 + 5) * 1000);
    expect(countdownState(START, now, "Asia/Colombo")).toEqual({
      kind: "before",
      days: 2,
      hours: 3,
      minutes: 4,
      seconds: 5,
    });
  });

  it("says it is the day until midnight in the wedding's zone, then just married", () => {
    // 11:59 pm Colombo on the wedding day.
    expect(countdownState(START, new Date("2027-03-20T18:29:00Z"), "Asia/Colombo").kind).toBe(
      "today",
    );
    // 12:01 am Colombo the next day.
    expect(countdownState(START, new Date("2027-03-20T18:31:00Z"), "Asia/Colombo").kind).toBe(
      "after",
    );
  });
});

describe("language fallbacks", () => {
  it("orders languages with the default first", () => {
    expect(orderLangs(["EN", "TA", "SI"], "SI")).toEqual(["SI", "EN", "TA"]);
    expect(orderLangs(["EN"], "TA")).toEqual(["TA", "EN"]);
  });

  it("falls back to the default language, then to the built-in text", () => {
    const texts = resolveTexts(
      [
        { lang: "EN", welcomeText: "Welcome!", brideParents: "Mr. & Mrs. Perera" },
        { lang: "SI", welcomeText: "  ", closingNote: "ස්තූතියි" },
      ],
      ["EN", "SI"],
      "EN",
    );
    expect(texts.welcomeText).toEqual({ EN: "Welcome!", SI: "Welcome!" });
    expect(texts.brideParents).toEqual({ EN: "Mr. & Mrs. Perera", SI: "Mr. & Mrs. Perera" });
    expect(texts.closingNote).toEqual({ EN: DEFAULT_TEXTS.EN.closingNote, SI: "ස්තූතියි" });
    expect(texts.groomParents).toEqual({ EN: "", SI: "" });
  });

  it("resolves per-language JSON columns", () => {
    expect(resolveLocalizedJson({ EN: "Poruwa", SI: "" }, ["EN", "SI"], "EN")).toEqual({
      EN: "Poruwa",
      SI: "Poruwa",
    });
    expect(resolveLocalizedJson(null, ["EN"], "EN")).toEqual({ EN: "" });
    expect(isUniform({ EN: "a", SI: "a" })).toBe(true);
    expect(isUniform({ EN: "a", SI: "b" })).toBe(false);
  });
});

describe("guest-page strings", () => {
  it("has every key in all three languages", () => {
    const keys = Object.keys(MESSAGES.EN).sort();
    expect(Object.keys(MESSAGES.SI).sort()).toEqual(keys);
    expect(Object.keys(MESSAGES.TA).sort()).toEqual(keys);
    for (const lang of ["EN", "SI", "TA"] as const) {
      for (const key of keys) expect(MESSAGES[lang][key as keyof typeof MESSAGES.EN]).not.toBe("");
    }
  });

  it("fills placeholders, including per-language values", () => {
    expect(translate("EN", "og.title", { couple: "Kasun & Nethmi" })).toBe(
      "Kasun & Nethmi are getting married",
    );
    expect(translate("SI", "rsvp.replyBy", { date: { EN: "1 March", SI: "මාර්තු 1" } })).toContain(
      "මාර්තු 1",
    );
    expect(pluralKey("EN", "rsvp.seats", 1)).toBe("rsvp.seats_one");
    expect(pluralKey("EN", "rsvp.seats", 3)).toBe("rsvp.seats_other");
    const { t, plural } = makeTranslator(["EN", "TA"]);
    expect(Object.keys(t("loading"))).toEqual(["EN", "TA"]);
    expect(plural("rsvp.seats", 2).EN).toBe("We have reserved 2 seats for you");
    expect(pick({ EN: "", TA: "x" }, "EN")).toBe("x");
  });
});

describe("invitation links", () => {
  it("builds personal and calendar links", () => {
    expect(invitePath("kasun-nethmi", "abc123def456")).toBe("/i/kasun-nethmi?g=abc123def456");
    expect(invitePath("demo2027")).toBe("/i/demo2027");
    expect(icsPath("demo2027", { lang: "SI", all: true })).toBe(
      "/api/calendar/demo2027?lang=SI&all=1",
    );
  });

  it("embeds the map pin or searches for the venue", () => {
    expect(mapEmbedUrl({ lat: 6.9, lng: 79.85, query: "x" })).toContain("q=6.9%2C79.85");
    expect(mapEmbedUrl({ lat: null, lng: null, query: "Lotus Hotel" })).toContain(
      "q=Lotus%20Hotel",
    );
    expect(mapEmbedUrl({ lat: null, lng: null, query: " " })).toBeNull();
  });

  it("makes WhatsApp links from E.164 numbers", () => {
    expect(whatsappHref("+94771234567")).toBe("https://wa.me/94771234567");
  });
});
