import { describe, expect, it } from "vitest";

import { describeActivity } from "@/lib/activity-labels";
import { canEraseGuests } from "@/lib/guests/erase-rules";

describe("canEraseGuests", () => {
  const startAt = new Date("2027-03-20T04:00:00Z");

  it("is not offered before the wedding", () => {
    expect(canEraseGuests({ status: "PUBLISHED", startAt }, new Date("2027-03-20T03:59:00Z"))).toBe(
      false,
    );
  });

  it("is offered once the wedding has started", () => {
    expect(canEraseGuests({ status: "PUBLISHED", startAt }, new Date("2027-03-20T04:01:00Z"))).toBe(
      true,
    );
  });

  it("is offered for an archived wedding at any time", () => {
    expect(canEraseGuests({ status: "ARCHIVED", startAt }, new Date("2026-01-01T00:00:00Z"))).toBe(
      true,
    );
  });
});

describe("activity log", () => {
  it("describes deleting all guest data", () => {
    expect(describeActivity("guest.erased", { count: 42 }, null, true)).toBe(
      "Deleted all guest data (42 guests)",
    );
  });
});
