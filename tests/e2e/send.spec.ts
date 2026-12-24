import { type BrowserContext, expect, type Page, test } from "@playwright/test";

import { dropWedding, getGuest, makeGuest, makeWedding, query, weddingId } from "./db";
import { authFile } from "./helpers";

/**
 * Phase 7: Send Invites (Section 6.5). Each test uses its own wedding. wa.me is stubbed so no
 * request leaves the machine; we check the URL WhatsApp would receive.
 */
const sendPage = (id: string, qs = "") => `/admin/weddings/${id}/send${qs}`;

interface LogRow {
  kind: string;
  channel: string;
  bodySnapshot: string;
  undoneAt: Date | null;
}
const logs = (guestId: string) =>
  query<LogRow>(
    `SELECT kind, channel, "bodySnapshot", "undoneAt" FROM "MessageLog" WHERE "guestId" = $1 ORDER BY "createdAt"`,
    [guestId],
  );

async function stubWhatsApp(context: BrowserContext) {
  await context.route("https://wa.me/**", (route) =>
    route.fulfill({ contentType: "text/plain", body: "WhatsApp stub" }),
  );
}

/** Click something that opens wa.me in a new tab; returns the decoded message and phone. */
async function openWhatsApp(page: Page, click: () => Promise<void>) {
  const popup = page.waitForEvent("popup");
  await click();
  const tab = await popup;
  const url = new URL(tab.url());
  await tab.close();
  return { phone: url.pathname.slice(1), text: url.searchParams.get("text") ?? "" };
}

test.describe("send invites", () => {
  test.use({ storageState: authFile("admin") });
  let wedding: { id: string; weddingCode: string };

  test.beforeEach(async ({ context }) => {
    wedding = await makeWedding({});
    await stubWhatsApp(context);
  });
  test.afterEach(async () => {
    await dropWedding(wedding.id);
  });

  test("send on WhatsApp marks the guest sent, and undo reverts it", async ({ page }) => {
    const guest = await makeGuest(wedding.weddingCode, {
      displayName: "Nimal & family",
      phoneE164: "+94771234567",
    });
    await page.goto(sendPage(wedding.id));
    const row = page.getByTestId(`send-row-${guest.id}`);
    await expect(row.getByText("Not sent", { exact: true })).toBeVisible();

    const sent = await openWhatsApp(page, () =>
      row.getByRole("link", { name: "Send on WhatsApp" }).click(),
    );
    expect(sent.phone).toBe("94771234567");
    expect(sent.text).toContain("Dear Nimal & family");
    expect(sent.text).toContain(`/i/${wedding.weddingCode}?g=${guest.guestCode}`);

    await expect(row.getByText(/Invitation sent/)).toBeVisible();
    await expect(row.getByText("Sent", { exact: true })).toBeVisible();
    const after = await getGuest(guest.id);
    expect(after.inviteStatus).toBe("SENT");
    expect(after.sentAt).not.toBeNull();
    expect(await logs(guest.id)).toMatchObject([
      { kind: "INVITE", channel: "WHATSAPP_LINK", bodySnapshot: sent.text, undoneAt: null },
    ]);

    await row.getByRole("button", { name: "Undo" }).click();
    await expect(row.getByText("Not sent", { exact: true })).toBeVisible();
    await expect.poll(async () => (await getGuest(guest.id)).inviteStatus).toBe("NOT_SENT");
    expect((await getGuest(guest.id)).sentAt).toBeNull();
    expect((await logs(guest.id))[0]?.undoneAt).not.toBeNull();
  });

  test("copy message, then mark as sent from the toast", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const guest = await makeGuest(wedding.weddingCode, { displayName: "Priya Rajan" });
    await page.goto(sendPage(wedding.id));
    const row = page.getByTestId(`send-row-${guest.id}`);
    await expect(row.getByText("No WhatsApp number")).toBeVisible();
    await expect(page.getByText(/1 without a WhatsApp number/)).toBeVisible();

    await row.getByRole("button", { name: "Copy message for Priya Rajan" }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Dear Priya Rajan");
    await page.getByRole("button", { name: "Mark as sent" }).click();
    await expect(row.getByText(/Invitation sent .*\(copied\)/)).toBeVisible();
    expect(await logs(guest.id)).toMatchObject([{ kind: "INVITE", channel: "COPY" }]);
  });

  test("one by one: send, skip, send, with progress", async ({ page }) => {
    const guests: Awaited<ReturnType<typeof makeGuest>>[] = [];
    for (const [i, name] of ["Guest One", "Guest Two", "Guest Three"].entries()) {
      guests.push(
        await makeGuest(wedding.weddingCode, { displayName: name, phoneE164: `+9477123450${i}` }),
      );
    }
    await makeGuest(wedding.weddingCode, { displayName: "No Phone" });

    await page.goto(sendPage(wedding.id));
    await page.getByRole("button", { name: "Send one by one (3)" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Guest 1 of 3")).toBeVisible();
    await expect(dialog.getByText("Guest One", { exact: true })).toBeVisible();
    const first = await openWhatsApp(page, () =>
      dialog.getByRole("link", { name: "Open WhatsApp" }).click(),
    );
    expect(first.phone).toBe("94771234500");

    await expect(dialog.getByText("Guest 2 of 3")).toBeVisible();
    await dialog.getByRole("button", { name: "Skip" }).click();
    await expect(dialog.getByText("Guest Three", { exact: true })).toBeVisible();
    await openWhatsApp(page, () => dialog.getByRole("link", { name: "Open WhatsApp" }).click());

    await expect(dialog.getByText("All done")).toBeVisible();
    await expect(dialog.getByText("2 sent, 1 skipped.")).toBeVisible();
    await expect.poll(async () => (await getGuest(guests[2]!.id)).inviteStatus).toBe("SENT");
    expect((await getGuest(guests[0]!.id)).inviteStatus).toBe("SENT");
    expect((await getGuest(guests[1]!.id)).inviteStatus).toBe("NOT_SENT");
  });

  test("reminders go to invited guests without a reply, and show in the log", async ({ page }) => {
    const waiting = await makeGuest(wedding.weddingCode, {
      displayName: "Waiting Guest",
      phoneE164: "+94771234511",
      inviteStatus: "SENT",
    });
    const notInvited = await makeGuest(wedding.weddingCode, { displayName: "Not Invited" });

    await page.goto(sendPage(wedding.id, "?tab=reminder"));
    const row = page.getByTestId(`send-row-${waiting.id}`);
    await expect(row).toBeVisible();
    await expect(page.getByTestId(`send-row-${notInvited.id}`)).toHaveCount(0);
    const reminder = await openWhatsApp(page, () =>
      row.getByRole("link", { name: "Send on WhatsApp" }).click(),
    );
    expect(reminder.text).toContain("gentle reminder");
    await expect(row.getByText(/Reminder sent/)).toBeVisible();

    await page.getByRole("link", { name: "Message log" }).click();
    const entry = page.getByTestId("log-entry").first();
    await expect(entry).toContainText("Waiting Guest");
    await expect(entry).toContainText("Reminder");
    await expect(entry).toContainText("Super Admin");
  });

  test("a date change after sending suggests an update message", async ({ page }) => {
    const guest = await makeGuest(wedding.weddingCode, {
      displayName: "Invited Earlier",
      phoneE164: "+94771234522",
      inviteStatus: "SENT",
    });
    await query(
      `UPDATE "Wedding" SET "scheduleChangedAt" = now() AT TIME ZONE 'UTC' WHERE id = $1`,
      [wedding.id],
    );
    await page.goto(sendPage(wedding.id));
    await expect(page.getByText(/after 1 guest was invited/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Update (1)" })).toBeVisible();
    await page.getByRole("link", { name: "Send them an update message" }).click();

    const row = page.getByTestId(`send-row-${guest.id}`);
    const update = await openWhatsApp(page, () =>
      row.getByRole("link", { name: "Send on WhatsApp" }).click(),
    );
    expect(update.text).toContain("please note an update");
    await expect(row.getByText(/Update sent/)).toBeVisible();
    // Once everyone has the update, the count and the banner go away.
    await page.goto(sendPage(wedding.id));
    await expect(page.getByRole("link", { name: "Update", exact: true })).toBeVisible();
    await expect(page.getByText(/after 1 guest was invited/)).toHaveCount(0);
  });
});

test.describe("viewer", () => {
  test.use({ storageState: authFile("viewer") });

  test("cannot open Send Invites", async ({ page }) => {
    await page.goto(sendPage(await weddingId("demo2027")));
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});
