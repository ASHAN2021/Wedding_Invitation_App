import { expect, test } from "@playwright/test";

import { authFile, signIn } from "./helpers";

test.describe("signed out", () => {
  test("admin pages redirect to the login page", async ({ page }) => {
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/admin\/login\?callbackUrl=%2Fadmin%2Fusers/);
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("the root opens the admin login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("wrong password shows an error", async ({ page }) => {
    // A fresh email each run, so repeated runs do not trip the login rate limit (5 per 15 min).
    await signIn(
      page,
      `nobody-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`,
      "wrong-password-123",
    );
    await expect(page.getByText("Incorrect email or password.")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);
    // What was typed stays, so it can be corrected.
    await expect(page.getByLabel("Password")).toHaveValue("wrong-password-123");

    // Trying again with an empty field shows only the field's message, not the old one.
    await page.getByLabel("Password").fill("");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Enter your password")).toBeVisible();
    await expect(page.getByText("Incorrect email or password.")).toHaveCount(0);
  });

  test("forgot password explains when email is not set up", async ({ page }) => {
    await page.goto("/admin/forgot-password");
    await page.getByLabel("Email").fill("someone@example.com");
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText(/reset link is on its way|ask your Super Admin/)).toBeVisible();
  });
});

test.describe("signed in", () => {
  test.use({ storageState: authFile("couple") });

  test("signing out ends the session", async ({ page, isMobile }) => {
    await page.goto("/admin");
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
    // Retry until the page has hydrated and the menu opens.
    await expect(async () => {
      await page.getByRole("button", { name: "Account menu" }).click();
      await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible({
        timeout: 1_000,
      });
    }).toPass();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/admin\/login/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  });
});
