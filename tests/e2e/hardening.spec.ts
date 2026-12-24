import { expect, test } from "@playwright/test";

import { DEMO_WEDDING, dropWedding, makeGuest, makeWedding, query, weddingId } from "./db";
import { authFile } from "./helpers";

/** Phase 9: security headers, error pages, guest data deletion and contact privacy. */
test.describe("security headers and error pages", () => {
  test("pages send a strict CSP and refuse framing, except the admin preview", async ({
    request,
  }) => {
    const login = await request.get("/admin/login");
    const csp = login.headers()["content-security-policy"] ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(login.headers()["x-frame-options"]).toBe("DENY");
    expect(login.headers()["x-content-type-options"]).toBe("nosniff");
    expect(login.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(login.headers()["permissions-policy"]).toContain("camera=()");

    const invite = await request.get(`/i/${DEMO_WEDDING}`);
    expect(invite.headers()["x-robots-tag"]).toContain("noindex");
    expect(invite.headers()["content-security-policy"]).toContain(
      "frame-src 'self' https://www.google.com",
    );

    const preview = await request.get("/admin/preview/anything", { maxRedirects: 0 });
    expect(preview.headers()["content-security-policy"]).toContain("frame-ancestors 'self'");
    expect(preview.headers()["x-frame-options"]).toBe("SAMEORIGIN");
  });

  test("an unknown address shows a friendly 404 in every language", async ({ page }) => {
    const res = await page.goto("/this/does/not/exist");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "We couldn’t find this page" })).toBeVisible();
    await expect(page.getByText("මෙම පිටුව සොයා ගත නොහැකි විය")).toBeVisible();
  });
});

test.describe("delete all guest data", () => {
  test.use({ storageState: authFile("admin") });

  test("is only offered after the wedding, then removes every guest", async ({ page }) => {
    const future = await makeWedding({});
    const past = await makeWedding({ startAt: new Date(Date.now() - 2 * 86_400_000) });
    try {
      await makeGuest(future.weddingCode, { displayName: "E2E Future Guest" });
      await page.goto(`/admin/weddings/${future.id}/settings`);
      await expect(page.getByText(/Available after the wedding date/)).toBeVisible();
      await expect(page.getByRole("button", { name: "Delete all guest data" })).toBeDisabled();

      await makeGuest(past.weddingCode, {
        displayName: "E2E Past Guest 1",
        phoneE164: "+94771110001",
      });
      await makeGuest(past.weddingCode, { displayName: "E2E Past Guest 2" });
      await page.goto(`/admin/weddings/${past.id}/settings`);
      await page.getByRole("button", { name: "Delete all guest data" }).click();
      const dialog = page.getByRole("dialog", { name: "Delete all guest data?" });
      const confirm = dialog.getByRole("button", { name: "Delete everything" });
      await expect(confirm).toBeDisabled();
      await dialog.getByLabel("Type DELETE to confirm").fill("DELETE");
      await confirm.click();
      await expect(page.getByText("2 guests and their data deleted.")).toBeVisible();

      const [row] = await query<{ n: string }>(
        `SELECT count(*)::text AS n FROM "Guest" WHERE "weddingId" = $1`,
        [past.id],
      );
      expect(row?.n).toBe("0");
      const logs = await query<{ meta: unknown }>(
        `SELECT meta FROM "ActivityLog" WHERE "weddingId" = $1 AND action = 'guest.erased'`,
        [past.id],
      );
      expect(logs.map((l) => l.meta)).toEqual([{ count: 2 }]);
      await page.goto(`/admin/weddings/${past.id}/activity`);
      await expect(
        page.getByText("Deleted all guest data (2 guests)").filter({ visible: true }),
      ).toBeVisible();
    } finally {
      await dropWedding(future.id);
      await dropWedding(past.id);
    }
  });
});

test.describe("viewer privacy", () => {
  test.use({ storageState: authFile("viewer") });

  test("sees guest names but no phone numbers, and cannot search by number", async ({ page }) => {
    const id = await weddingId(DEMO_WEDDING);
    await page.goto(`/admin/weddings/${id}/guests`);
    await expect(
      page.getByText("Kumari Aunty & family").filter({ visible: true }).first(),
    ).toBeVisible();
    await expect(page.getByText(/\+94 77/)).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: /Phone/ })).toHaveCount(0);

    await page.goto(`/admin/weddings/${id}/guests?q=0771000010`);
    await expect(page.getByText("No guests match these filters.")).toBeVisible();

    await page.goto(`/admin/weddings/${id}/rsvps?tab=replies`);
    await expect(
      page.getByText("Kumari Aunty & family").filter({ visible: true }).first(),
    ).toBeVisible();
    await expect(page.getByText(/\+94 77/)).toHaveCount(0);
  });
});
