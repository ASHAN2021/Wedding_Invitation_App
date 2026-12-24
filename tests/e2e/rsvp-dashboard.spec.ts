import { expect, type Page, test } from "@playwright/test";

import {
  DEMO_WEDDING,
  dropWedding,
  getGuest,
  getRsvp,
  makeGuest,
  makeWedding,
  query,
  weddingId,
} from "./db";
import { authFile } from "./helpers";

/**
 * Phase 8: RSVP Dashboard (Section 6.6). Each test uses its own wedding, so the totals are exact.
 */
const dashboard = (id: string, qs = "") => `/admin/weddings/${id}/rsvps${qs}`;

/** The number on a summary card. */
const stat = (page: Page, label: string) =>
  page
    .getByTestId("stat")
    .filter({ has: page.getByText(label, { exact: true }) })
    .getByTestId("stat-value");

/** A reply as the guest page would store it (plain SQL; times in UTC like the app). */
async function reply(
  guestId: string,
  data: { status: string; people: number; wish?: string; approved?: boolean },
) {
  await query(
    `INSERT INTO "Rsvp" (id, "guestId", status, "peopleCount", "wishesMessage", "wishesApproved",
       "changedBy", "submittedAt", "updatedAt")
     VALUES (gen_random_uuid()::text, $1, $2::"RsvpStatus", $3, $4, $5, 'GUEST',
       now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC')`,
    [guestId, data.status, data.people, data.wish ?? null, data.approved ?? false],
  );
  await query(
    `INSERT INTO "RsvpHistory" (id, "rsvpId", status, "peopleCount", snapshot, "changedBy", "createdAt")
     SELECT gen_random_uuid()::text, id, status, "peopleCount", '{}'::jsonb, 'GUEST',
       now() AT TIME ZONE 'UTC'
     FROM "Rsvp" WHERE "guestId" = $1`,
    [guestId],
  );
  await query(
    `UPDATE "Guest" SET "rsvpStatus" = $2::"RsvpStatus", "inviteStatus" = 'OPENED',
       "repliedAt" = now() AT TIME ZONE 'UTC' WHERE id = $1`,
    [guestId, data.status],
  );
}

test.describe("RSVP dashboard", () => {
  test.use({ storageState: authFile("admin") });

  let wedding: { id: string; weddingCode: string };
  test.beforeEach(async () => {
    wedding = await makeWedding({});
  });
  test.afterEach(async () => {
    await dropWedding(wedding.id);
  });

  test("a guest's reply shows up in the headcount without reloading", async ({ page, browser }) => {
    const guest = await makeGuest(wedding.weddingCode, { displayName: "E2E Dash Guest" });
    await makeGuest(wedding.weddingCode, { displayName: "E2E Dash Other" });

    await page.clock.install();
    await page.goto(dashboard(wedding.id));
    await expect(stat(page, "Invitations")).toHaveText("2");
    await expect(stat(page, "People coming")).toHaveText("0");
    await expect(stat(page, "No reply yet")).toHaveText("2");

    // The guest replies with 2 people from their own phone.
    const guestContext = await browser.newContext({ storageState: undefined });
    const invite = await guestContext.newPage();
    await invite.goto(`/i/${wedding.weddingCode}?g=${guest.guestCode}`);
    await invite.getByRole("button", { name: "Open the invitation" }).click();
    const form = invite.locator("section.inv-rsvp");
    await form.getByText("Joyfully accept", { exact: true }).click();
    await form.getByRole("button", { name: "More people" }).click();
    await form.getByRole("button", { name: "Send my reply" }).click();
    await expect(form.getByText("Thank you!")).toBeVisible();
    await guestContext.close();

    // The dashboard refreshes itself every 30 seconds.
    await page.clock.fastForward("00:31");
    await expect(stat(page, "People coming")).toHaveText("2");
    await expect(stat(page, "Attending")).toHaveText("1");
    await expect(stat(page, "Replied")).toHaveText("1");
    await expect(page.getByRole("img", { name: /2 invitations: Attending 1/ })).toBeVisible();
  });

  test("edit a reply for a guest, approve a wish, see both in the activity log", async ({
    page,
  }) => {
    const guest = await makeGuest(wedding.weddingCode, { displayName: "E2E Phone Reply" });
    await reply(guest.id, {
      status: "ATTENDING",
      people: 1,
      wish: "Many happy returns from E2E",
    });

    await page.goto(dashboard(wedding.id, "?tab=replies"));
    const row = page
      .locator('[data-testid="rsvp-row"], [data-testid="rsvp-card"]')
      .filter({ visible: true })
      .filter({ hasText: "E2E Phone Reply" });
    await expect(row.getByText("Attending")).toBeVisible();
    await row.getByRole("button", { name: "Edit reply for E2E Phone Reply" }).click();

    const dialog = page.getByRole("dialog", { name: "Edit reply" });
    await dialog.getByText("Maybe", { exact: true }).click();
    await dialog.getByLabel("People coming").fill("4");
    await dialog.getByRole("button", { name: "Save reply" }).click();
    // More than the 3 seats offered: the admin must confirm.
    await expect(dialog.getByText(/4 people is more than the 3 seats offered/)).toBeVisible();
    await dialog.getByRole("button", { name: "Save anyway" }).click();
    await expect(page.getByText("Reply for E2E Phone Reply saved.")).toBeVisible();
    await expect(row.getByText("by admin")).toBeVisible();
    await expect(row.getByText("4 / 3")).toBeVisible();

    const saved = await getRsvp(guest.id);
    expect(saved).toMatchObject({ status: "MAYBE", peopleCount: 4, changedBy: "ADMIN" });
    expect(saved.history).toEqual(["ATTENDING", "MAYBE"]);
    expect((await getGuest(guest.id)).rsvpStatus).toBe("MAYBE");

    // Wishes: approve for the wishes wall.
    await page.getByRole("link", { name: "Wishes (1 waiting)" }).click();
    const wish = page.getByTestId("wish").filter({ hasText: "Many happy returns from E2E" });
    await expect(wish.getByText("Waiting")).toBeVisible();
    await wish.getByRole("button", { name: "Approve" }).click();
    await expect(wish.getByText("On the wall")).toBeVisible();
    expect((await getRsvp(guest.id)).wishesApproved).toBe(true);

    await page.goto(`/admin/weddings/${wedding.id}/activity`);
    const entries = page.getByTestId("activity-entry");
    await expect(entries.first()).toContainText("Put E2E Phone Reply's wish on the wishes wall");
    await expect(
      entries.filter({ hasText: "Changed E2E Phone Reply's reply to maybe, 4 people" }),
    ).toHaveCount(1);

    await page.getByRole("link", { name: "Messages" }).click();
    await expect(page.getByText("Nothing here yet")).toBeVisible();
  });

  test("export to Excel and CSV, and print the attendee list", async ({ page }) => {
    const coming = await makeGuest(wedding.weddingCode, { displayName: "E2E Coming Family" });
    const declined = await makeGuest(wedding.weddingCode, { displayName: "=E2E Declined" });
    await reply(coming.id, { status: "ATTENDING", people: 2 });
    await reply(declined.id, { status: "NOT_ATTENDING", people: 0 });

    await page.goto(dashboard(wedding.id));
    await page.getByRole("button", { name: "Export" }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: /Excel/ }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(
      new RegExp(`^rsvps-${wedding.weddingCode}-.*\\.xlsx$`),
    );

    const csv = await page.request.get(`/api/export/${wedding.id}?format=csv`);
    expect(csv.headers()["content-type"]).toContain("text/csv");
    const text = await csv.text();
    expect(text).toContain("E2E Coming Family");
    expect(text).toContain("Attending");
    // A name that looks like a formula is neutralised.
    expect(text).toContain("'=E2E Declined");

    await page.goto(`/admin/print/${wedding.id}`);
    await expect(page.getByRole("heading", { name: /attendee list/ })).toBeVisible();
    await expect(page.getByRole("cell", { name: "E2E Coming Family" })).toBeVisible();
    await expect(page.getByText("=E2E Declined")).toHaveCount(0);
    await expect(page.getByText(/2 people on 1 reply/)).toBeVisible();
  });
});

test.describe("viewer", () => {
  test.use({ storageState: authFile("viewer") });

  test("can see the dashboard but not edit or export", async ({ page }) => {
    const id = await weddingId(DEMO_WEDDING);
    await page.goto(dashboard(id, "?tab=replies"));
    await expect(page.getByRole("heading", { name: "RSVP Dashboard" })).toBeVisible();
    await expect(
      page
        .locator('[data-testid="rsvp-row"], [data-testid="rsvp-card"]')
        .filter({ visible: true })
        .first(),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^Edit reply/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Export" })).toHaveCount(0);

    const res = await page.request.get(`/api/export/${id}?format=csv`);
    expect(res.status()).toBe(404);
    await page.goto(`/admin/print/${id}`);
    await expect(
      page.getByText(/could not be found|not found|couldn’t find/i).first(),
    ).toBeVisible();
  });
});
