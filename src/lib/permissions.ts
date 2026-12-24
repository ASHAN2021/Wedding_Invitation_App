/**
 * Role and permission rules (Section 3). Pure functions, so they are unit-tested directly
 * and shared by pages, server actions and route handlers. The *server* always enforces them;
 * the UI only uses them to hide buttons.
 */
import type { UserRole, WeddingRole } from "@/generated/prisma/enums";

/** A user's effective access to one wedding. */
export type WeddingAccess = "SUPER_ADMIN" | WeddingRole; // "ADMIN" | "VIEWER"

export type WeddingAction =
  | "view" //            see the wedding, guest list and RSVP dashboard
  | "edit" //            change setup, guests, RSVPs; send invites
  | "export" //          download guest data (personal data, so not for viewers)
  | "manageMembers" //   invite helpers to this wedding
  | "archive" //         archive / unarchive
  | "eraseGuests" //     delete all guest data after the event (Section 12)
  | "duplicate" //       copy the setup into a new wedding
  | "delete"; //         delete the wedding

const ALLOWED: Record<WeddingAction, readonly WeddingAccess[]> = {
  view: ["SUPER_ADMIN", "ADMIN", "VIEWER"],
  edit: ["SUPER_ADMIN", "ADMIN"],
  export: ["SUPER_ADMIN", "ADMIN"],
  manageMembers: ["SUPER_ADMIN", "ADMIN"],
  archive: ["SUPER_ADMIN", "ADMIN"],
  eraseGuests: ["SUPER_ADMIN", "ADMIN"],
  duplicate: ["SUPER_ADMIN"],
  delete: ["SUPER_ADMIN"],
};

/** Effective access: Super Admins see every wedding; others need a membership. */
export function weddingAccessFor(
  userRole: UserRole,
  membershipRole: WeddingRole | null | undefined,
): WeddingAccess | null {
  if (userRole === "SUPER_ADMIN") return "SUPER_ADMIN";
  return membershipRole ?? null;
}

export function canOnWedding(access: WeddingAccess | null, action: WeddingAction): boolean {
  return access !== null && ALLOWED[action].includes(access);
}

/** Global (not per-wedding) actions. */
export type GlobalAction = "createWedding" | "manageUsers" | "manageMusicLibrary";

export function canGlobal(userRole: UserRole, _action: GlobalAction): boolean {
  // Today every global action is Super Admin only.
  return userRole === "SUPER_ADMIN";
}

/** Labels shown in the UI. */
export const ACCESS_LABEL: Record<WeddingAccess, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Wedding Admin",
  VIEWER: "Viewer",
};
