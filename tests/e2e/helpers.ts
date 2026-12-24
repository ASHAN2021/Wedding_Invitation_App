import type { Page } from "@playwright/test";

/** Seeded accounts (see prisma/seed.ts). All use SEED_ADMIN_PASSWORD. */
export const ACCOUNTS = {
  admin: process.env.SEED_ADMIN_EMAIL?.toLowerCase() ?? "admin@example.com",
  couple: "couple@example.com",
  viewer: "viewer@example.com",
} as const;
export type Role = keyof typeof ACCOUNTS;

export const PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "";
export const authFile = (role: Role): string => `playwright/.auth/${role}.json`;

export async function signIn(page: Page, email: string, password = PASSWORD): Promise<void> {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}
