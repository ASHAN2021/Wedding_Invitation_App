import "server-only";

import { io } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import type { UserRole } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  canGlobal,
  canOnWedding,
  type GlobalAction,
  type WeddingAccess,
  type WeddingAction,
  weddingAccessFor,
} from "@/lib/permissions";
import { ActionError } from "@/lib/result";

/**
 * Data Access Layer: the only place that turns the session cookie into a user and decides access.
 * Pages use the `require…Page` helpers (redirect / 404); server actions use `assert…`
 * (throw ActionError, turned into `{ ok: false }` by `runAction`).
 */

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

/** Current user for this request, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  // Auth.js generates random values before reading the cookie; io() keeps that out of the
  // prerendered static shell (Cache Components would otherwise report it).
  await io();
  const session = await auth();
  const u = session?.user;
  if (!u?.id || !u.email) return null;
  return { id: u.id, name: u.name ?? u.email, email: u.email, role: u.role };
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  return user;
}

export async function requireGlobalPage(action: GlobalAction): Promise<SessionUser> {
  const user = await requireUser();
  if (!canGlobal(user.role, action)) redirect("/admin");
  return user;
}

const loadAccess = cache(async (userId: string, role: UserRole, weddingId: string) => {
  const wedding = await db.wedding.findFirst({
    where: { id: weddingId, deletedAt: null },
    include: { members: { where: { userId }, select: { role: true } } },
  });
  if (!wedding) return null;
  const access = weddingAccessFor(role, wedding.members[0]?.role);
  if (!access) return null;
  const { members: _members, ...rest } = wedding;
  return { wedding: rest, access };
});

export type WeddingContext = NonNullable<Awaited<ReturnType<typeof loadAccess>>> & {
  user: SessionUser;
};

/**
 * For pages under /admin/weddings/[id]. Responds 404 when the wedding does not exist *or* the
 * user has no access, so other weddings' existence is not revealed.
 */
export async function requireWeddingPage(
  weddingId: string,
  action: WeddingAction = "view",
): Promise<WeddingContext> {
  const user = await requireUser();
  const ctx = await loadAccess(user.id, user.role, weddingId);
  if (!ctx || !canOnWedding(ctx.access, action)) notFound();
  return { ...ctx, user };
}

/** For server actions: throws ActionError when not signed in or not allowed. */
export async function assertUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new ActionError("Your session has ended. Please sign in again.");
  return user;
}

export async function assertGlobal(action: GlobalAction): Promise<SessionUser> {
  const user = await assertUser();
  if (!canGlobal(user.role, action))
    throw new ActionError("You do not have permission to do that.");
  return user;
}

export async function assertWedding(
  weddingId: string,
  action: WeddingAction,
): Promise<WeddingContext> {
  const user = await assertUser();
  const ctx = await loadAccess(user.id, user.role, weddingId);
  if (!ctx) throw new ActionError("Wedding not found.");
  if (!canOnWedding(ctx.access, action)) {
    throw new ActionError("You do not have permission to do that.");
  }
  return { ...ctx, user };
}

/** Weddings the user can open, newest event first (sidebar switcher and home page). */
export async function listAccessibleWeddings(user: SessionUser) {
  const where =
    user.role === "SUPER_ADMIN"
      ? { deletedAt: null }
      : { deletedAt: null, members: { some: { userId: user.id } } };
  const weddings = await db.wedding.findMany({
    where,
    orderBy: { startAt: "desc" },
    select: {
      id: true,
      weddingCode: true,
      status: true,
      brideShortName: true,
      groomShortName: true,
      startAt: true,
      timezone: true,
      members: { where: { userId: user.id }, select: { role: true } },
    },
  });
  return weddings.map(({ members, ...w }) => ({
    ...w,
    access: weddingAccessFor(user.role, members[0]?.role) as WeddingAccess,
  }));
}
