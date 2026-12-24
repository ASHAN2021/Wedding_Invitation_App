import { randomBytes } from "node:crypto";

/** Lowercase letters and digits: readable in URLs and safe to type. */
export const CODE_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export const WEDDING_CODE_LENGTH = 8;
export const GUEST_CODE_LENGTH = 12;

/**
 * Cryptographically random code from CODE_ALPHABET.
 * Uses rejection sampling so every character is equally likely
 * (a plain `byte % 36` would slightly favour the first characters).
 */
export function randomCode(length: number): string {
  const alphabetSize = CODE_ALPHABET.length; // 36
  const limit = 256 - (256 % alphabetSize); // 252: largest multiple of 36 below 256
  let out = "";
  while (out.length < length) {
    for (const byte of randomBytes(length * 2)) {
      if (byte >= limit) continue;
      out += CODE_ALPHABET[byte % alphabetSize];
      if (out.length === length) break;
    }
  }
  return out;
}

export const generateWeddingCode = (): string => randomCode(WEDDING_CODE_LENGTH);
export const generateGuestCode = (): string => randomCode(GUEST_CODE_LENGTH);

export function isValidCode(value: unknown, length: number): value is string {
  return typeof value === "string" && value.length === length && /^[a-z0-9]+$/.test(value);
}

/**
 * Generate a code that does not exist yet. `exists` checks the database;
 * collisions are astronomically rare, but we retry instead of assuming.
 */
export async function generateUniqueCode(
  generate: () => string,
  exists: (code: string) => Promise<boolean>,
  maxAttempts = 5,
): Promise<string> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const code = generate();
    if (!(await exists(code))) return code;
  }
  throw new Error(`Could not generate a unique code after ${maxAttempts} attempts`);
}
