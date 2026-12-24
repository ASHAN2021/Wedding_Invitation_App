// Extra fields carried in the Auth.js user, session and JWT.
import type { DefaultSession } from "next-auth";

import type { UserRole } from "@/generated/prisma/enums";

declare module "next-auth" {
  interface User {
    role: UserRole;
    tokenVersion: number;
  }
  interface Session {
    user: { id: string; role: UserRole } & DefaultSession["user"];
  }
}

// next-auth/jwt re-exports this module, so the interface must be augmented here.
declare module "@auth/core/jwt" {
  interface JWT {
    uid: string;
    role: UserRole;
    tokenVersion: number;
  }
}
