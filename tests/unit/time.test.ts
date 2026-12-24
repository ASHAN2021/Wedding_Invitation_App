import { describe, expect, it } from "vitest";

import {
  formatDate,
  formatTime,
  timeZoneOffsetMs,
  utcToZonedParts,
  zonedTimeToUtc,
} from "@/lib/time";

const COLOMBO = "Asia/Colombo";

describe("Asia/Colombo conversion", () => {
  it("has a fixed +05:30 offset", () => {
    expect(timeZoneOffsetMs(new Date("2027-03-20T00:00:00Z"), COLOMBO)).toBe(5.5 * 3600_000);
    expect(timeZoneOffsetMs(new Date("2027-08-01T00:00:00Z"), COLOMBO)).toBe(5.5 * 3600_000);
  });

  it("converts Sri Lanka wall-clock time to UTC", () => {
    expect(zonedTimeToUtc("2027-03-20", "10:12", COLOMBO).toISOString()).toBe(
      "2027-03-20T04:42:00.000Z",
    );
  });

  it("handles times that fall on the previous UTC day", () => {
    expect(zonedTimeToUtc("2027-03-20", "03:00", COLOMBO).toISOString()).toBe(
      "2027-03-19T21:30:00.000Z",
    );
  });

  it("round-trips back to wall-clock parts", () => {
    const utc = zonedTimeToUtc("2027-12-31", "23:45", COLOMBO);
    expect(utcToZonedParts(utc, COLOMBO)).toEqual({ date: "2027-12-31", time: "23:45" });
  });

  it("formats in the wedding's zone, not the server's", () => {
    const utc = new Date("2027-03-20T04:42:00Z");
    expect(formatDate(utc, COLOMBO)).toBe("Sat, 20 Mar 2027");
    expect(formatTime(utc, COLOMBO).toLowerCase()).toBe("10:12 am");
  });

  it("rejects malformed input", () => {
    expect(() => zonedTimeToUtc("20-03-2027", "10:00", COLOMBO)).toThrow();
  });
});

describe("zones with daylight saving", () => {
  it("uses the right offset on each side of a change", () => {
    // London: GMT in January, BST (+01:00) in July.
    expect(zonedTimeToUtc("2027-01-15", "12:00", "Europe/London").toISOString()).toBe(
      "2027-01-15T12:00:00.000Z",
    );
    expect(zonedTimeToUtc("2027-07-15", "12:00", "Europe/London").toISOString()).toBe(
      "2027-07-15T11:00:00.000Z",
    );
  });
});
