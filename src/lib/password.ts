import { randomBytes, randomInt } from "node:crypto";

import { hash, verify } from "@node-rs/argon2";

/**
 * argon2id with OWASP-recommended parameters (19 MiB memory, 2 iterations).
 * Kept free of `server-only` so the seed script (plain Node) can use it too.
 */
const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

export { MIN_PASSWORD_LENGTH } from "./password-rules";

export function hashPassword(plain: string): Promise<string> {
  return hash(plain, ARGON2_OPTIONS);
}

export async function verifyPassword(passwordHash: string, plain: string): Promise<boolean> {
  try {
    return await verify(passwordHash, plain);
  } catch {
    // Malformed hash: treat as a failed login rather than crashing.
    return false;
  }
}

/** Readable random temporary password, e.g. "Kite-7f3a-92c1-d04e" (shown once to the admin). */
export function generateTempPassword(): string {
  const words = ["Lotus", "Moon", "Kite", "Pearl", "River", "Jasmine", "Coral", "Amber", "Cedar"];
  const word = words[randomInt(words.length)]!;
  const hex = randomBytes(6).toString("hex");
  return `${word}-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}
