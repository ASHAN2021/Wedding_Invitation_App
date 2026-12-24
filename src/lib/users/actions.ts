"use server";

import { revalidatePath } from "next/cache";

import type { WeddingRole } from "@/generated/prisma/enums";
import { parseInput, runAction } from "@/lib/actions";
import { logActivity } from "@/lib/activity";
import { assertGlobal, assertWedding, type SessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { generateTempPassword, hashPassword } from "@/lib/password";
import { ActionError, type ActionResult, fail, ok } from "@/lib/result";
import {
  adminResetPasswordSchema,
  assignMemberSchema,
  createUserSchema,
  inviteHelperSchema,
  removeMemberSchema,
  setUserActiveSchema,
} from "@/lib/validation/users";

/** A password the admin passes on; shown once in the UI, never stored in plain text. */
type WithTempPassword = { tempPassword: string | null };

const revalidateAdmin = (): void => revalidatePath("/admin", "layout");

// ───────────── Super Admin: users ─────────────

export async function createUser(input: unknown): Promise<ActionResult<WithTempPassword>> {
  return runAction(async () => {
    const me = await assertGlobal("manageUsers");
    const parsed = parseInput(createUserSchema, input);
    if (!parsed.ok) return parsed.result;
    const { name, email, role, password } = parsed.data;

    if (await db.user.findUnique({ where: { email } })) {
      return fail("A user with this email already exists.", { email: ["Already in use"] });
    }
    const tempPassword = password ? null : generateTempPassword();
    const user = await db.user.create({
      data: { name, email, role, passwordHash: await hashPassword(password || tempPassword!) },
    });
    await logActivity({
      action: "user.created",
      entityType: "User",
      entityId: user.id,
      userId: me.id,
    });
    revalidateAdmin();
    return ok({ tempPassword });
  });
}

export async function setUserActive(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const me = await assertGlobal("manageUsers");
    const parsed = parseInput(setUserActiveSchema, input);
    if (!parsed.ok) return parsed.result;
    const { userId, active } = parsed.data;
    if (userId === me.id) return fail("You cannot deactivate your own account.");

    // Deactivating also bumps tokenVersion, which ends the user's sessions immediately.
    await db.user.update({
      where: { id: userId },
      data: active ? { isActive: true } : { isActive: false, tokenVersion: { increment: 1 } },
    });
    await logActivity({
      action: active ? "user.activated" : "user.deactivated",
      entityType: "User",
      entityId: userId,
      userId: me.id,
    });
    revalidateAdmin();
    return ok();
  });
}

export async function adminResetPassword(input: unknown): Promise<ActionResult<WithTempPassword>> {
  return runAction(async () => {
    const me = await assertGlobal("manageUsers");
    const parsed = parseInput(adminResetPasswordSchema, input);
    if (!parsed.ok) return parsed.result;
    const { userId, password } = parsed.data;

    const tempPassword = password ? null : generateTempPassword();
    await db.user.update({
      where: { id: userId },
      data: {
        passwordHash: await hashPassword(password || tempPassword!),
        tokenVersion: { increment: 1 },
      },
    });
    await logActivity({
      action: "user.passwordResetByAdmin",
      entityType: "User",
      entityId: userId,
      userId: me.id,
    });
    return ok({ tempPassword });
  });
}

// ───────────── Memberships ─────────────

/**
 * Prevents leaving a wedding without any Wedding Admin, unless a Super Admin is doing it
 * (Super Admins can always reach every wedding).
 */
async function assertKeepsAnAdmin(
  actor: SessionUser,
  weddingId: string,
  userId: string,
  newRole: WeddingRole | null,
): Promise<void> {
  if (actor.role === "SUPER_ADMIN" || newRole === "ADMIN") return;
  const current = await db.weddingMember.findUnique({
    where: { userId_weddingId: { userId, weddingId } },
  });
  if (current?.role !== "ADMIN") return;
  const admins = await db.weddingMember.count({ where: { weddingId, role: "ADMIN" } });
  if (admins <= 1) throw new ActionError("A wedding needs at least one Wedding Admin.");
}

/** Super Admin (Users page) or Wedding Admin (Settings): give an existing user access. */
export async function assignMember(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(assignMemberSchema, input);
    if (!parsed.ok) return parsed.result;
    const { userId, weddingId, role } = parsed.data;
    const { user: me } = await assertWedding(weddingId, "manageMembers");

    const target = await db.user.findUnique({ where: { id: userId } });
    if (!target) return fail("User not found.");
    await assertKeepsAnAdmin(me, weddingId, userId, role);

    await db.weddingMember.upsert({
      where: { userId_weddingId: { userId, weddingId } },
      update: { role },
      create: { userId, weddingId, role },
    });
    await logActivity({
      action: "member.assigned",
      entityType: "WeddingMember",
      entityId: userId,
      weddingId,
      userId: me.id,
      meta: { role },
    });
    revalidateAdmin();
    return ok();
  });
}

export async function removeMember(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(removeMemberSchema, input);
    if (!parsed.ok) return parsed.result;
    const { userId, weddingId } = parsed.data;
    const { user: me } = await assertWedding(weddingId, "manageMembers");
    await assertKeepsAnAdmin(me, weddingId, userId, null);

    await db.weddingMember.deleteMany({ where: { userId, weddingId } });
    await logActivity({
      action: "member.removed",
      entityType: "WeddingMember",
      entityId: userId,
      weddingId,
      userId: me.id,
    });
    revalidateAdmin();
    return ok();
  });
}

/**
 * Wedding Admin invites a helper by email. Existing users just get access; a new account is
 * created with a temporary password that the admin passes on (shown once).
 */
export async function inviteHelper(input: unknown): Promise<ActionResult<WithTempPassword>> {
  return runAction(async () => {
    const parsed = parseInput(inviteHelperSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, name, email, role } = parsed.data;
    const { user: me } = await assertWedding(weddingId, "manageMembers");

    let target = await db.user.findUnique({ where: { email } });
    let tempPassword: string | null = null;
    if (target) {
      if (!target.isActive) return fail("This account is deactivated. Ask the Super Admin.");
      if (target.role === "SUPER_ADMIN")
        return fail("Super Admins already have access to every wedding.");
      await assertKeepsAnAdmin(me, weddingId, target.id, role);
    } else {
      tempPassword = generateTempPassword();
      target = await db.user.create({
        data: { name, email, role: "USER", passwordHash: await hashPassword(tempPassword) },
      });
      await logActivity({
        action: "user.created",
        entityType: "User",
        entityId: target.id,
        userId: me.id,
      });
    }

    await db.weddingMember.upsert({
      where: { userId_weddingId: { userId: target.id, weddingId } },
      update: { role },
      create: { userId: target.id, weddingId, role },
    });
    await logActivity({
      action: "member.assigned",
      entityType: "WeddingMember",
      entityId: target.id,
      weddingId,
      userId: me.id,
      meta: { role },
    });
    revalidateAdmin();
    return ok({ tempPassword });
  });
}
