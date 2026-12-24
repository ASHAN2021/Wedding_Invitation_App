"use server";

import { createHash, randomBytes } from "node:crypto";

import { AuthError } from "next-auth";
import { headers } from "next/headers";

import { parseInput, runAction } from "@/lib/actions";
import { logActivity } from "@/lib/activity";
import { signIn, signOut } from "@/lib/auth";
import { assertUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { isEmailEnabled, sendEmail } from "@/lib/email";
import { hashPassword, verifyPassword } from "@/lib/password";
import { clientIp, rateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { type ActionResult, fail, ok } from "@/lib/result";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  safeAdminRedirect,
} from "@/lib/validation/auth";

const RESET_TOKEN_TTL_MS = 60 * 60_000; // 1 hour
const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex");

export async function loginAction(input: unknown): Promise<ActionResult> {
  const parsed = parseInput(loginSchema, input);
  if (!parsed.ok) return parsed.result;
  const { email, password, callbackUrl } = parsed.data;
  try {
    // Throws a redirect on success (handled by Next.js), AuthError on failure.
    await signIn("credentials", { email, password, redirectTo: safeAdminRedirect(callbackUrl) });
    return ok();
  } catch (error) {
    if (error instanceof AuthError) {
      const code = (error as AuthError & { code?: string }).code;
      if (code === "rate_limited") {
        return fail("Too many sign-in attempts. Please wait 15 minutes and try again.");
      }
      return fail("Incorrect email or password.");
    }
    throw error;
  }
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/admin/login" });
}

/** Always answers the same way, so it cannot be used to find out which emails have accounts. */
export async function requestPasswordReset(
  input: unknown,
): Promise<ActionResult<{ emailEnabled: boolean }>> {
  return runAction<{ emailEnabled: boolean }>(async () => {
    const parsed = parseInput(forgotPasswordSchema, input);
    if (!parsed.ok) return parsed.result;
    const { email } = parsed.data;

    if (!isEmailEnabled()) return ok({ emailEnabled: false });

    const limit = await rateLimit(
      RATE_LIMITS.passwordReset,
      `${clientIp(await headers())}:${email}`,
    );
    if (!limit.allowed) return fail("Too many requests. Please try again later.");

    const user = await db.user.findUnique({ where: { email } });
    if (user?.isActive) {
      const token = randomBytes(32).toString("base64url");
      await db.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
        },
      });
      const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
      const link = `${base}/admin/reset-password?token=${token}`;
      await sendEmail({
        to: user.email,
        subject: "Reset your password",
        text: `Hello ${user.name},\n\nUse this link within 1 hour to choose a new password:\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
      });
    }
    return ok({ emailEnabled: true });
  });
}

export async function resetPassword(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = parseInput(resetPasswordSchema, input);
    if (!parsed.ok) return parsed.result;
    const { token, password } = parsed.data;

    const record = await db.passwordResetToken.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: true },
    });
    if (!record || record.usedAt || record.expiresAt < new Date() || !record.user.isActive) {
      return fail("This reset link is invalid or has expired. Please request a new one.");
    }

    await db.$transaction([
      db.user.update({
        where: { id: record.userId },
        // Bumping tokenVersion signs the user out everywhere.
        data: { passwordHash: await hashPassword(password), tokenVersion: { increment: 1 } },
      }),
      db.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      db.passwordResetToken.deleteMany({ where: { userId: record.userId, usedAt: null } }),
    ]);
    await logActivity({
      action: "user.passwordReset",
      entityType: "User",
      entityId: record.userId,
      userId: record.userId,
    });
    return ok();
  });
}

export async function changeOwnPassword(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const me = await assertUser();
    const parsed = parseInput(changePasswordSchema, input);
    if (!parsed.ok) return parsed.result;

    const user = await db.user.findUniqueOrThrow({ where: { id: me.id } });
    if (!(await verifyPassword(user.passwordHash, parsed.data.currentPassword))) {
      return fail("Your current password is not correct.", {
        currentPassword: ["Not correct"],
      });
    }
    await db.user.update({
      where: { id: me.id },
      data: {
        passwordHash: await hashPassword(parsed.data.password),
        tokenVersion: { increment: 1 },
      },
    });
    await logActivity({
      action: "user.passwordChanged",
      entityType: "User",
      entityId: me.id,
      userId: me.id,
    });
    // tokenVersion changed, so this session is now invalid: send the user to sign in again.
    await signOut({ redirectTo: "/admin/login?changed=1" });
    return ok();
  });
}
