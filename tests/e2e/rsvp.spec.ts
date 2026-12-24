import { expect, type Page, test } from "@playwright/test";

import {
  DEMO_WEDDING,
  dropTestGuests,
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
 * Phase 5: RSVP (Section 7.4) and open tracking (Section 5, rule 4). The demo wedding asks for a
 * meal, dietary needs, wishes, a yes/no and a choice question; each test uses its own guest.
 */
async function openInvite(page: Page, path: string) {
  await page.goto(path);
  const seal = page.getByRole("button", { name: "Open the invitation" });
  await expect(seal).toBeEnabled();
  await seal.click();
  await expect(page.locator(".inv-gate")).toHaveCount(0);
}

const rsvp = (page: Page) => page.locator("section.inv-rsvp");

test.afterAll(async () => {
  await dropTestGuests();
});

test.describe("guest RSVP", () => {
  test("accept with details, see the thank-you card, then change to decline", async ({ page }) => {
    const guest = await makeGuest(DEMO_WEDDING, { displayName: "E2E accept", maxSeats: 3 });
    await openInvite(page, `/i/${DEMO_WEDDING}?g=${guest.guestCode}`);
    const form = rsvp(page);

    await expect(form.getByText("We have reserved 3 seats for you")).toBeVisible();
    // Nothing chosen yet: sending asks for an answer.
    await form.getByRole("button", { name: "Send my reply" }).click();
    await expect(form.getByText("Please choose an answer")).toBeVisible();

    await form.getByText("Joyfully accept", { exact: true }).click();
    // The people stepper stops at the reserved seats.
    const more = form.getByRole("button", { name: "More people" });
    await more.click();
    await more.click();
    await expect(more).toBeDisabled();
    await expect(form.locator("output")).toHaveText("3 people");

    // The meal is required when coming; the server checks it and marks the field.
    await form.getByRole("button", { name: "Send my reply" }).click();
    await expect(form.getByText("Please check the highlighted answers.")).toBeVisible();
    await expect(
      form.getByRole("group", { name: "Meal preference" }).getByText("Please choose an answer"),
    ).toBeVisible();

    await form.getByText("Vegetarian", { exact: true }).click();
    await form
      .getByRole("group")
      .filter({ hasText: /transport/i })
      .getByText("Yes")
      .click();
    await form.getByLabel(/Dietary needs/).fill("No peanuts");
    await form.getByLabel(/Your wishes/).fill("Wishing you both a lifetime of joy");
    await form.getByRole("button", { name: "Send my reply" }).click();

    await expect(form.getByText("Thank you!")).toBeVisible();
    await expect(form.getByText("Joyfully accepting · 3 people")).toBeVisible();
    await expect(form.getByRole("button", { name: "Add to calendar" })).toBeVisible();

    expect((await getGuest(guest.id)).rsvpStatus).toBe("ATTENDING");
    const saved = await getRsvp(guest.id);
    expect(saved).toMatchObject({
      peopleCount: 3,
      mealChoice: "veg",
      dietaryNotes: "No peanuts",
      wishesApproved: false,
      changedBy: "GUEST",
    });
    expect(saved.history).toEqual(["ATTENDING"]);

    // A reload shows the reply with "Change my reply".
    await openInvite(page, `/i/${DEMO_WEDDING}?g=${guest.guestCode}`);
    await expect(form.getByText("Joyfully accepting · 3 people")).toBeVisible();
    await form.getByRole("button", { name: "Change my reply" }).click();
    await form.getByText("Regretfully decline", { exact: true }).click();
    // Meal, people and questions only apply when coming.
    await expect(form.getByText("Vegetarian", { exact: true })).toHaveCount(0);
    await form.getByRole("button", { name: "Update my reply" }).click();
    await expect(form.getByText("We'll miss you. Thank you for letting us know.")).toBeVisible();
    await expect(form.getByRole("button", { name: "Add to calendar" })).toHaveCount(0);

    const changed = await getRsvp(guest.id);
    expect(changed).toMatchObject({ status: "NOT_ATTENDING", peopleCount: 0, mealChoice: null });
    expect(changed.history).toEqual(["ATTENDING", "NOT_ATTENDING"]);
  });

  test("replies are locked after the deadline", async ({ page }) => {
    const wedding = await makeWedding({ rsvpDeadline: new Date(Date.now() - 86_400_000) });
    try {
      const guest = await makeGuest(wedding.weddingCode, { displayName: "E2E late" });
      await openInvite(page, `/i/${wedding.weddingCode}?g=${guest.guestCode}`);
      await expect(
        rsvp(page).getByText("Replies are closed. Please contact the couple."),
      ).toBeVisible();
      await expect(rsvp(page).getByRole("button", { name: "Send my reply" })).toHaveCount(0);
    } finally {
      await dropWedding(wedding.id);
    }
  });

  test("public reply on the generic link creates a guest", async ({ page }) => {
    const wedding = await makeWedding({ allowPublicRsvp: true });
    try {
      await openInvite(page, `/i/${wedding.weddingCode}`);
      const form = rsvp(page);
      await form.getByText("Joyfully accept", { exact: true }).click();
      await form.getByRole("button", { name: "Send my reply" }).click();
      await expect(form.getByText("Please enter your name")).toBeVisible();

      await form.getByLabel("Your name").fill("E2E Public Guest");
      await form.getByLabel("Your phone number").fill("0771234567");
      await form.getByRole("button", { name: "More people" }).click();
      await form.getByRole("button", { name: "Send my reply" }).click();

      await expect(form.getByText("Thank you!")).toBeVisible();
      await expect(
        form.getByText("Keep this link to see or change your reply later:"),
      ).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`/i/${wedding.weddingCode}\\?g=[a-z0-9]{12}$`));

      const [row] = await query<{ id: string }>(`SELECT id FROM "Guest" WHERE "weddingId" = $1`, [
        wedding.id,
      ]);
      const guest = await getGuest(row?.id ?? "");
      expect(guest).toMatchObject({
        displayName: "E2E Public Guest",
        phoneE164: "+94771234567",
        source: "PUBLIC",
        rsvpStatus: "ATTENDING",
      });
      expect((await getRsvp(guest.id)).peopleCount).toBe(2);
    } finally {
      await dropWedding(wedding.id);
    }
  });

  test("the generic link without public replies shows no form", async ({ page }) => {
    await openInvite(page, `/i/${DEMO_WEDDING}`);
    await expect(page.locator("section.inv-rsvp")).toHaveCount(0);
  });
});

test.describe("open tracking", () => {
  test("counts opens of a personal link", async ({ page }) => {
    const guest = await makeGuest(DEMO_WEDDING, { displayName: "E2E opener" });
    const opened = page.waitForResponse((r) => r.url().endsWith("/api/open"));
    await page.goto(`/i/${DEMO_WEDDING}?g=${guest.guestCode}`);
    expect((await opened).status()).toBe(204);

    const first = await getGuest(guest.id);
    expect(first).toMatchObject({ inviteStatus: "OPENED", openCount: 1 });
    expect(first.firstOpenedAt).not.toBeNull();

    const again = page.waitForResponse((r) => r.url().endsWith("/api/open"));
    await page.reload();
    await again;
    const second = await getGuest(guest.id);
    expect(second.openCount).toBe(2);
    expect(second.firstOpenedAt).toEqual(first.firstOpenedAt);
  });

  test("ignores link-preview bots", async ({ request }) => {
    const guest = await makeGuest(DEMO_WEDDING, { displayName: "E2E bot target" });
    const response = await request.post("/api/open", {
      headers: { "User-Agent": "WhatsApp/2.23.20.0 A" },
      data: { wedding: DEMO_WEDDING, guestCode: guest.guestCode },
    });
    expect(response.status()).toBe(204);
    const after = await getGuest(guest.id);
    expect(after).toMatchObject({ inviteStatus: "NOT_SENT", openCount: 0, firstOpenedAt: null });
  });
});

test.describe("admin preview", () => {
  test.use({ storageState: authFile("admin") });

  test("cannot send a reply", async ({ page }) => {
    await page.goto(`/admin/preview/${await weddingId(DEMO_WEDDING)}?g=sample&open=1`);
    const form = page.locator("section.inv-rsvp");
    await form.getByText("Joyfully accept", { exact: true }).click();
    await expect(form.getByText("Preview: replies are not saved.")).toBeVisible();
    await expect(form.getByRole("button", { name: "Send my reply" })).toBeDisabled();
  });
});
