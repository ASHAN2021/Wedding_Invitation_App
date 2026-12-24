import "server-only";

import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { clientIp, rateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation/auth";

/** Sent to the login form; codes go into the URL, so they must not reveal which part was wrong. */
class InvalidLogin extends CredentialsSignin {
  code = "invalid";
}
class TooManyAttempts extends CredentialsSignin {
  code = "rate_limited";
}

const SEVEN_DAYS = 7 * 24 * 60 * 60;

/**
 * Auth.js v5. Sessions are JWTs in an httpOnly, SameSite=Lax cookie (secure on https).
 * - maxAge 7 days + updateAge 1 day = expires after 7 days without activity (Section 6.1).
 * - Every session read re-checks the user in the database (`jwt` callback), so deactivating a
 *   user or resetting their password (bumps tokenVersion) ends their sessions immediately.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: SEVEN_DAYS, updateAge: 24 * 60 * 60 },
  pages: { signIn: "/admin/login", error: "/admin/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw, request) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) throw new InvalidLogin();
        const { email, password } = parsed.data;

        const limit = await rateLimit(RATE_LIMITS.login, `${clientIp(request.headers)}:${email}`);
        if (!limit.allowed) throw new TooManyAttempts();

        const user = await db.user.findUnique({ where: { email } });
        // Verify even when the user is missing/inactive would be ideal for timing; argon2 is slow,
        // so we only skip it for unknown emails and accept the small timing difference.
        if (!user || !user.isActive) throw new InvalidLogin();
        if (!(await verifyPassword(user.passwordHash, password))) throw new InvalidLogin();

        await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          tokenVersion: user.tokenVersion,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // Fresh sign-in.
        token.uid = user.id!;
        token.role = user.role;
        token.tokenVersion = user.tokenVersion;
        return token;
      }
      if (!token.uid) return null;
      const current = await db.user.findUnique({
        where: { id: token.uid },
        select: { name: true, email: true, role: true, isActive: true, tokenVersion: true },
      });
      // Returning null clears the session cookie.
      if (!current || !current.isActive || current.tokenVersion !== token.tokenVersion) return null;
      token.role = current.role;
      token.name = current.name;
      token.email = current.email;
      return token;
    },
    session({ session, token }) {
      session.user.id = token.uid;
      session.user.role = token.role;
      return session;
    },
  },
});
