import { describe, expect, it, vi } from "vitest";

import {
  CODE_ALPHABET,
  generateGuestCode,
  generateUniqueCode,
  generateWeddingCode,
  isValidCode,
  randomCode,
} from "@/lib/codes";

describe("code generator", () => {
  it("creates guest codes of 12 chars from [a-z0-9]", () => {
    for (let i = 0; i < 200; i++) {
      expect(generateGuestCode()).toMatch(/^[a-z0-9]{12}$/);
    }
  });

  it("creates wedding codes of 8 chars from [a-z0-9]", () => {
    for (let i = 0; i < 200; i++) {
      expect(generateWeddingCode()).toMatch(/^[a-z0-9]{8}$/);
    }
  });

  it("does not repeat codes", () => {
    const codes = new Set(Array.from({ length: 5000 }, generateGuestCode));
    expect(codes.size).toBe(5000);
  });

  it("uses the whole alphabet", () => {
    const seen = new Set(randomCode(5000));
    expect(seen.size).toBe(CODE_ALPHABET.length);
  });

  it("validates codes", () => {
    expect(isValidCode("abc123def456", 12)).toBe(true);
    expect(isValidCode("ABC123def456", 12)).toBe(false);
    expect(isValidCode("abc123", 12)).toBe(false);
    expect(isValidCode("abc-23def456", 12)).toBe(false);
    expect(isValidCode(undefined, 12)).toBe(false);
  });
});

describe("generateUniqueCode", () => {
  it("retries when a code already exists", async () => {
    const generate = vi.fn().mockReturnValueOnce("taken").mockReturnValueOnce("free");
    const exists = vi.fn(async (code: string) => code === "taken");
    await expect(generateUniqueCode(generate, exists)).resolves.toBe("free");
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("gives up after the maximum attempts", async () => {
    await expect(
      generateUniqueCode(
        () => "same",
        async () => true,
        3,
      ),
    ).rejects.toThrow(/after 3 attempts/);
  });
});
