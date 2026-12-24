import { describe, expect, it } from "vitest";

import { loginSchema, resetPasswordSchema, safeAdminRedirect } from "@/lib/validation/auth";
import { createUserSchema } from "@/lib/validation/users";
import { createWeddingSchema, deleteWeddingSchema } from "@/lib/validation/wedding";
import { defaultSealInitials, firstLetter } from "@/lib/wedding-format";

describe("safeAdminRedirect", () => {
  it("keeps admin paths", () => {
    expect(safeAdminRedirect("/admin/weddings/abc")).toBe("/admin/weddings/abc");
  });
  it.each([
    null,
    undefined,
    "",
    "https://evil.example",
    "//evil.example",
    "/i/demo2027",
    "/admin\\..\\x",
  ])("falls back to /admin for %s", (url) => expect(safeAdminRedirect(url)).toBe("/admin"));
});

describe("auth schemas", () => {
  it("normalises the email", () => {
    const parsed = loginSchema.parse({ email: "  Admin@Example.COM ", password: "x" });
    expect(parsed.email).toBe("admin@example.com");
  });

  it("requires matching passwords of 10+ chars on reset", () => {
    const token = "t".repeat(43);
    expect(
      resetPasswordSchema.safeParse({ token, password: "short", confirm: "short" }).success,
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({ token, password: "long-enough-1", confirm: "different-1" })
        .success,
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({ token, password: "long-enough-1", confirm: "long-enough-1" })
        .success,
    ).toBe(true);
  });

  it("allows an empty password when creating a user (temporary one is generated)", () => {
    expect(
      createUserSchema.safeParse({ name: "A", email: "a@b.co", role: "USER", password: "" })
        .success,
    ).toBe(true);
    expect(
      createUserSchema.safeParse({ name: "A", email: "a@b.co", role: "USER", password: "short" })
        .success,
    ).toBe(false);
  });
});

describe("wedding schemas", () => {
  it("accepts names + date + time", () => {
    const ok = createWeddingSchema.safeParse({
      groomName: "Kasun",
      brideName: "Nethmi",
      date: "2027-03-20",
      time: "10:00",
    });
    expect(ok.success).toBe(true);
  });
  it("rejects bad dates and times", () => {
    expect(
      createWeddingSchema.safeParse({
        groomName: "K",
        brideName: "N",
        date: "20/03/2027",
        time: "10:00",
      }).success,
    ).toBe(false);
    expect(
      createWeddingSchema.safeParse({
        groomName: "K",
        brideName: "N",
        date: "2027-03-20",
        time: "25:00",
      }).success,
    ).toBe(false);
  });
  it("needs the typed confirmation to delete", () => {
    expect(deleteWeddingSchema.safeParse({ weddingId: "x", confirm: "delete" }).success).toBe(
      false,
    );
    expect(deleteWeddingSchema.safeParse({ weddingId: "x", confirm: "DELETE" }).success).toBe(true);
  });
});

describe("seal initials", () => {
  it("uses the first letter of each name, groom first", () => {
    expect(defaultSealInitials("kasun", "Nethmi")).toBe("K & N");
  });
  it("keeps whole Sinhala/Tamil letters and emoji", () => {
    expect(firstLetter("කසුන්")).toBe("ක");
    expect(firstLetter("நேத்மி")).toBe("நே");
    expect(firstLetter("🌸 Anjali")).toBe("🌸");
  });
});
