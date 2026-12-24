import { describe, expect, it } from "vitest";

import { canGlobal, canOnWedding, weddingAccessFor, type WeddingAction } from "@/lib/permissions";

const ACTIONS: WeddingAction[] = [
  "view",
  "edit",
  "export",
  "manageMembers",
  "archive",
  "eraseGuests",
  "duplicate",
  "delete",
];

const allowed = (access: ReturnType<typeof weddingAccessFor>) =>
  ACTIONS.filter((a) => canOnWedding(access, a));

describe("weddingAccessFor", () => {
  it("gives Super Admins access to every wedding, member or not", () => {
    expect(weddingAccessFor("SUPER_ADMIN", null)).toBe("SUPER_ADMIN");
    expect(weddingAccessFor("SUPER_ADMIN", "VIEWER")).toBe("SUPER_ADMIN");
  });

  it("uses the membership role for normal users", () => {
    expect(weddingAccessFor("USER", "ADMIN")).toBe("ADMIN");
    expect(weddingAccessFor("USER", "VIEWER")).toBe("VIEWER");
  });

  it("gives no access to a normal user who is not a member", () => {
    expect(weddingAccessFor("USER", null)).toBeNull();
    expect(weddingAccessFor("USER", undefined)).toBeNull();
  });
});

describe("canOnWedding", () => {
  it("Super Admin can do everything", () => {
    expect(allowed("SUPER_ADMIN")).toEqual(ACTIONS);
  });

  it("Wedding Admin can manage the wedding but not duplicate or delete it", () => {
    expect(allowed("ADMIN")).toEqual([
      "view",
      "edit",
      "export",
      "manageMembers",
      "archive",
      "eraseGuests",
    ]);
  });

  it("Viewer is read-only and cannot export personal data", () => {
    expect(allowed("VIEWER")).toEqual(["view"]);
  });

  it("no access means nothing is allowed", () => {
    expect(allowed(null)).toEqual([]);
  });
});

describe("canGlobal", () => {
  it("only Super Admins can create weddings or manage users", () => {
    expect(canGlobal("SUPER_ADMIN", "createWedding")).toBe(true);
    expect(canGlobal("SUPER_ADMIN", "manageUsers")).toBe(true);
    expect(canGlobal("USER", "createWedding")).toBe(false);
    expect(canGlobal("USER", "manageUsers")).toBe(false);
    expect(canGlobal("USER", "manageMusicLibrary")).toBe(false);
  });
});
