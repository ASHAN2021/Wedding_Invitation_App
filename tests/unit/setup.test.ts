import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createUploadToken, verifyUploadToken } from "@/lib/storage/local";
import { isSafeKey, isTmpKeyFor, photoKey, tmpUploadKey } from "@/lib/storage/keys";
import { rsvpSchema, slugSchema, venueSchema } from "@/lib/validation/setup";
import { isReadyToPublish, publishChecklist } from "@/lib/weddings/checklist";
import { contrastRatio, getTheme, resolveThemeColors, THEMES } from "@/themes";

describe("publish checklist (Section 6.3 j)", () => {
  const complete = {
    groomFullName: "Kasun Fernando",
    brideFullName: "Nethmi Perera",
    groomShortName: "Kasun",
    brideShortName: "Nethmi",
    startAt: new Date(),
    venueName: "Cinnamon Grand",
    hasMainPhoto: true,
    eventCount: 1,
  };

  it("is ready when everything is set", () => {
    expect(isReadyToPublish(publishChecklist(complete))).toBe(true);
  });

  it("lists what is missing", () => {
    const items = publishChecklist({
      ...complete,
      venueName: " ",
      hasMainPhoto: false,
      eventCount: 0,
    });
    expect(isReadyToPublish(items)).toBe(false);
    expect(items.filter((i) => !i.done).map((i) => i.key)).toEqual([
      "venue",
      "mainPhoto",
      "events",
    ]);
  });
});

describe("themes", () => {
  it("has at least 3 themes with unique keys and readable text", () => {
    expect(THEMES.length).toBeGreaterThanOrEqual(3);
    expect(new Set(THEMES.map((t) => t.key)).size).toBe(THEMES.length);
    for (const t of THEMES) {
      // Body text on paper must meet WCAG AA (4.5:1).
      expect(contrastRatio(t.colors.ink, t.colors.paper)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.colors.onAccent, t.colors.accent)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("falls back to the default theme and applies a custom accent", () => {
    expect(getTheme("nope").key).toBe("ivory-gold");
    const colors = resolveThemeColors(getTheme("blush-floral"), "#123456");
    expect(colors.accent).toBe("#123456");
    expect(colors.seal).toBe("#123456");
    expect(resolveThemeColors(getTheme("blush-floral"), "red").accent).toBe("#b0566a");
  });

  it("computes WCAG contrast", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
  });
});

describe("storage keys", () => {
  it("only accepts temp keys issued for the same wedding", () => {
    const key = tmpUploadKey("wedding1");
    expect(isTmpKeyFor(key, "wedding1")).toBe(true);
    expect(isTmpKeyFor(key, "wedding2")).toBe(false);
    expect(isTmpKeyFor("tmp/wedding1/../x", "wedding1")).toBe(false);
    expect(isTmpKeyFor(photoKey("wedding1"), "wedding1")).toBe(false);
  });

  it("refuses unsafe keys", () => {
    expect(isSafeKey(photoKey("w1"))).toBe(true);
    for (const bad of ["", "/etc/passwd", "a/../b", "a/./b", "a\\b", "a//b", "a/b c"]) {
      expect(isSafeKey(bad)).toBe(false);
    }
  });
});

describe("local upload tokens", () => {
  const previous = process.env.AUTH_SECRET;
  beforeAll(() => {
    process.env.AUTH_SECRET = "test-secret-for-upload-tokens";
  });
  afterAll(() => {
    process.env.AUTH_SECRET = previous;
  });

  it("round-trips and expires", () => {
    const now = Date.now();
    const token = createUploadToken("tmp/w1/abc", 1000, now);
    expect(verifyUploadToken(token, now)).toMatchObject({ k: "tmp/w1/abc", m: 1000 });
    expect(verifyUploadToken(token, now + 11 * 60_000)).toBeNull();
  });

  it("rejects tampered tokens", () => {
    const token = createUploadToken("tmp/w1/abc", 1000);
    const [data, mac] = token.split(".") as [string, string];
    const forged = Buffer.from(
      JSON.stringify({ k: "tmp/w1/abc", m: 10 ** 9, e: Date.now() + 1e6 }),
    ).toString("base64url");
    expect(verifyUploadToken(`${forged}.${mac}`)).toBeNull();
    expect(verifyUploadToken(`${data}.x${mac.slice(1)}`)).toBeNull();
    expect(verifyUploadToken("garbage")).toBeNull();
  });
});

describe("setup schemas", () => {
  const venue = {
    date: "2027-03-20",
    startTime: "10:12",
    endTime: "",
    venueName: "",
    hallName: "",
    address: "",
    mapsUrl: "",
    latitude: "",
    longitude: "",
    dressCode: "",
    shiftEvents: true,
  };

  it("needs both coordinates or neither", () => {
    expect(venueSchema.safeParse(venue).success).toBe(true);
    expect(venueSchema.safeParse({ ...venue, latitude: "6.9" }).success).toBe(false);
    expect(venueSchema.safeParse({ ...venue, latitude: "6.9", longitude: "79.8" }).success).toBe(
      true,
    );
    expect(venueSchema.safeParse({ ...venue, latitude: "96", longitude: "79.8" }).success).toBe(
      false,
    );
    expect(venueSchema.safeParse({ ...venue, mapsUrl: "https://example.com" }).success).toBe(false);
  });

  const rsvp = {
    deadlineDate: "",
    deadlineTime: "",
    allowMaybe: true,
    defaultMaxSeats: 2,
    askWishes: true,
    askMeal: false,
    mealOptions: [],
    askDietary: false,
    allowPublicRsvp: false,
    showWishesWall: false,
    questions: [],
  };
  const empty = { EN: "", SI: "", TA: "" };

  it("validates RSVP settings", () => {
    expect(rsvpSchema.safeParse(rsvp).success).toBe(true);
    expect(rsvpSchema.safeParse({ ...rsvp, deadlineDate: "2027-03-01" }).success).toBe(false);
    expect(rsvpSchema.safeParse({ ...rsvp, defaultMaxSeats: 21 }).success).toBe(false);
    expect(rsvpSchema.safeParse({ ...rsvp, askMeal: true }).success).toBe(false); // needs options
    expect(
      rsvpSchema.safeParse({
        ...rsvp,
        questions: [
          {
            type: "SINGLE_CHOICE",
            required: false,
            labels: { ...empty, SI: "ප්‍රශ්නය" },
            options: [],
          },
        ],
      }).success,
    ).toBe(false); // a choice question needs 2+ choices
    expect(
      rsvpSchema.safeParse({
        ...rsvp,
        questions: [
          { type: "YES_NO", required: true, labels: { ...empty, TA: "கேள்வி" }, options: [] },
        ],
      }).success,
    ).toBe(true); // a label in any one language is enough
  });

  it("validates custom slugs", () => {
    const ok = (s: string) => slugSchema.safeParse({ weddingId: "w", customSlug: s }).success;
    expect(ok("kasun-nethmi")).toBe(true);
    expect(ok("Kasun-Nethmi")).toBe(true); // lower-cased
    expect(ok("")).toBe(true); // remove
    expect(ok("ab")).toBe(false);
    expect(ok("-kasun")).toBe(false);
    expect(ok("kasun--nethmi")).toBe(false);
    expect(ok("kasun nethmi")).toBe(false);
  });
});
