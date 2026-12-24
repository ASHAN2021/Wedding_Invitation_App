import { type Browser, expect, type Page, test } from "@playwright/test";

import { authFile } from "./helpers";

/**
 * Pages are partially prerendered: the shell is already sent (HTTP 200) when the access check
 * runs, so a denied page shows the not-found screen instead of returning a 404 status.
 */
async function expectNotFound(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
}

/** The id of a wedding, read from the Super Admin's wedding list. */
async function weddingIdFor(browser: Browser, name: string): Promise<string> {
  const ctx = await browser.newContext({ storageState: authFile("admin") });
  const page = await ctx.newPage();
  await page.goto("/admin");
  const href = await page.getByRole("link", { name, exact: true }).getAttribute("href");
  await ctx.close();
  return href!.split("/").pop()!;
}

test.describe("Super Admin", () => {
  test.use({ storageState: authFile("admin") });

  test("sees every wedding and creates a new one", async ({ page }) => {
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Weddings", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Kasun & Nethmi", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ruwan & Sanduni", exact: true })).toBeVisible();

    const groom = `Groom${Date.now()}`;
    await page.getByRole("button", { name: "New wedding" }).click();
    await page.getByLabel("Groom's name").fill(groom);
    await page.getByLabel("Bride's name").fill("Tester");
    await page.getByLabel("Wedding date").fill("2027-11-05");
    await page.getByRole("button", { name: "Create wedding" }).click();

    await expect(page).toHaveURL(/\/admin\/weddings\/[a-z0-9]+$/);
    await expect(page.getByRole("heading", { name: `${groom} & Tester`, level: 1 })).toBeVisible();
    await expect(page.getByText("Fri, 5 Nov 2027, 10:00 am (Sri Lanka time)")).toBeVisible();
  });

  test("creates a user and gets a temporary password", async ({ page }) => {
    await page.goto("/admin/users");
    await page.getByRole("button", { name: "New user" }).click();
    await page.getByLabel("Name").fill("E2E Helper");
    await page.getByLabel("Email").fill(`helper-${Date.now()}@example.com`);
    await page.getByRole("button", { name: "Create user" }).click();
    await expect(page.getByTestId("temp-password")).toHaveText(
      /^[A-Za-z]+-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}$/,
    );
  });
});

test.describe("Wedding Admin", () => {
  test.use({ storageState: authFile("couple") });

  test("sees only their own wedding", async ({ page }) => {
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "My weddings", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Kasun & Nethmi", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ruwan & Sanduni", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "New wedding" })).toHaveCount(0);
  });

  test("cannot open another wedding by URL", async ({ page, browser }) => {
    const otherId = await weddingIdFor(browser, "Ruwan & Sanduni");
    await page.goto(`/admin/weddings/${otherId}`);
    await expectNotFound(page);
    await expect(page.getByText("Ruwan")).toHaveCount(0);
  });

  test("cannot open the Users page", async ({ page }) => {
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/admin$/);
  });

  test("can open Settings for their wedding", async ({ page, browser }) => {
    const id = await weddingIdFor(browser, "Kasun & Nethmi");
    await page.goto(`/admin/weddings/${id}/settings`);
    await expect(page.getByText("People with access")).toBeVisible();
    await expect(page.getByText("viewer@example.com")).toBeVisible();
  });
});

test.describe("Viewer", () => {
  test.use({ storageState: authFile("viewer") });

  test("can view the overview but not edit", async ({ page, browser }) => {
    const id = await weddingIdFor(browser, "Kasun & Nethmi");
    await page.goto(`/admin/weddings/${id}`);
    await expect(page.getByText("Your access: Viewer")).toBeVisible();
    await expect(page.getByRole("link", { name: "Open Wedding Setup" })).toHaveCount(0);

    for (const path of ["setup", "settings", "send"]) {
      await page.goto(`/admin/weddings/${id}/${path}`);
      await expectNotFound(page);
    }
  });
});
