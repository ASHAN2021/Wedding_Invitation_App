import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { DEMO_WEDDING, dropTestGuests, makeGuest, weddingId } from "./db";
import { authFile } from "./helpers";

/**
 * Phase 9: automated accessibility checks (Section 7.7, WCAG 2.1 AA) with axe on the guest
 * page and the main admin pages. axe finds about half of real problems; the rest is manual.
 */
async function expectNoViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(" "))
        .join("\n  ")}`,
  );
  expect(summary, summary.join("\n")).toEqual([]);
}

test.describe("guest pages", () => {
  test.afterAll(async () => {
    await dropTestGuests();
  });

  test("invitation: envelope and opened page", async ({ page }) => {
    const guest = await makeGuest(DEMO_WEDDING, { displayName: "E2E Axe Guest" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/i/${DEMO_WEDDING}?g=${guest.guestCode}`);
    const seal = page.getByRole("button", { name: "Open the invitation" });
    await expect(seal).toBeEnabled();
    await expectNoViolations(page);

    await seal.click();
    await expect(page.locator(".inv-gate")).toHaveCount(0);
    await expectNoViolations(page);
  });

  test("not found pages", async ({ page }) => {
    await page.goto("/i/nosuchwedding");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoViolations(page);
    await page.goto("/no-such-page");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoViolations(page);
  });

  test("login page", async ({ page }) => {
    await page.goto("/admin/login");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expectNoViolations(page);
  });
});

test.describe("admin pages", () => {
  test.use({ storageState: authFile("admin") });

  const pages = [
    "",
    "/setup",
    "/setup/rsvp",
    "/guests",
    "/send",
    "/rsvps",
    "/rsvps?tab=replies",
    "/rsvps?tab=wishes",
    "/activity",
    "/settings",
  ];
  for (const path of pages) {
    test(`wedding page ${path || "/"}`, async ({ page }) => {
      const id = await weddingId(DEMO_WEDDING);
      await page.goto(`/admin/weddings/${id}${path}`);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await expectNoViolations(page);
    });
  }

  test("weddings list", async ({ page }) => {
    await page.goto("/admin");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expectNoViolations(page);
  });
});
