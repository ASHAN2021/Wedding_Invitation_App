import { describe, expect, it } from "vitest";

import { formatPhone, normalizePhone } from "@/lib/phone";

const e164 = (raw: string) => {
  const r = normalizePhone(raw);
  return r.ok ? r.e164 : null;
};

describe("normalizePhone (Section 6.4)", () => {
  it.each([
    ["0771234567", "+94771234567"],
    ["771234567", "+94771234567"],
    ["+94771234567", "+94771234567"],
    ["94 77 123 4567", "+94771234567"],
    ["077-123-4567", "+94771234567"],
    ["(077) 123 4567", "+94771234567"],
    ["0094771234567", "+94771234567"],
    ["0112345678", "+94112345678"], // Colombo landline
  ])("accepts Sri Lankan format %s", (input, expected) => {
    expect(e164(input)).toBe(expected);
  });

  it.each([
    ["+44 7911 123456", "+447911123456"],
    ["+61 412 345 678", "+61412345678"],
    ["0044 7911 123456", "+447911123456"],
  ])("accepts foreign number %s with country code", (input, expected) => {
    expect(e164(input)).toBe(expected);
  });

  it.each(["", "   ", "12345", "077123456789012", "abc", "077 123 45x7", "+94 12"])(
    "rejects %j",
    (input) => {
      expect(normalizePhone(input).ok).toBe(false);
    },
  );

  it("formats for display", () => {
    expect(formatPhone("+94771234567")).toBe("+94 77 123 4567");
    expect(formatPhone(null)).toBe("");
  });
});
