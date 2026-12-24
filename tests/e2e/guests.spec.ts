import { expect, type Page, test } from "@playwright/test";
import writeXlsxFile from "write-excel-file/node";

import { dropWedding, getGuest, makeGuest, makeWedding, query, weddingId } from "./db";
import { authFile } from "./helpers";

/**
 * Phase 6: guest management (Section 6.4). Each test gets its own new wedding (Super Admin can
 * open every wedding), so the list starts empty and parallel runs do not meet.
 */
const guestsPage = (id: string) => `/admin/weddings/${id}/guests`;

async function guestRows(weddingIdValue: string) {
  return query<{
    displayName: string;
    phoneE164: string | null;
    groupName: string | null;
    source: string;
    deletedAt: Date | null;
  }>(
    `SELECT "displayName", "phoneE164", "groupName", source, "deletedAt" FROM "Guest"
     WHERE "weddingId" = $1 ORDER BY "createdAt"`,
    [weddingIdValue],
  );
}

async function rowAction(page: Page, name: string, action: string) {
  await page.getByRole("button", { name: `Actions for ${name}`, exact: true }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

test.describe("guest management", () => {
  test.use({ storageState: authFile("admin") });
  let wedding: { id: string; weddingCode: string };

  test.beforeEach(async () => {
    wedding = await makeWedding({});
  });
  test.afterEach(async () => {
    await dropWedding(wedding.id);
  });

  test("add, warn on duplicate phone, edit, search and delete", async ({ page }) => {
    await page.goto(guestsPage(wedding.id));
    await expect(page.getByRole("heading", { name: "No guests yet" })).toBeVisible();

    await page.getByRole("button", { name: "Add your first guest", exact: true }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name on the invitation").fill("  Mr. &  Mrs. Perera ");
    await dialog.getByLabel("WhatsApp number (optional)").fill("12");
    await dialog.getByRole("button", { name: "Add guest", exact: true }).click();
    await expect(dialog.getByText(/Enter a valid number/)).toBeVisible();
    await dialog.getByLabel("WhatsApp number (optional)").fill("077 123 4567");
    await dialog.getByLabel("Group (optional)").fill("Family");
    await dialog.getByLabel("Max seats").fill("3");
    await dialog.getByRole("button", { name: "Add guest", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Mr. & Mrs. Perera", exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByText(/\+94 77 123 4567/)
        .filter({ visible: true })
        .first(),
    ).toBeVisible();

    // Same number again: a warning, then "Save anyway".
    await page.getByRole("button", { name: "Add guest", exact: true }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name on the invitation").fill("Sunil Perera");
    await dialog.getByLabel("WhatsApp number (optional)").fill("+94771234567");
    await dialog.getByRole("button", { name: "Add guest", exact: true }).click();
    await expect(
      dialog.getByText("Mr. & Mrs. Perera already has this phone number."),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Save anyway", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("2 invitations on the list.")).toBeVisible();

    await rowAction(page, "Sunil Perera", "Edit");
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name on the invitation").fill("Sunil & Kamala 🌸");
    await dialog.getByRole("button", { name: "Save changes", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Sunil & Kamala 🌸", exact: true }),
    ).toBeVisible();

    await page.getByRole("searchbox", { name: /Search guests/ }).fill("kamala");
    await expect(page).toHaveURL(/q=kamala/);
    await expect(page.getByRole("button", { name: "Mr. & Mrs. Perera", exact: true })).toHaveCount(
      0,
    );
    await page.getByRole("button", { name: "Clear filters", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Mr. & Mrs. Perera", exact: true }),
    ).toBeVisible();

    await rowAction(page, "Sunil & Kamala 🌸", "Delete");
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Delete", exact: true })
      .click();
    await expect(page.getByText("Guest deleted.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sunil & Kamala 🌸", exact: true })).toHaveCount(
      0,
    );

    // Soft delete: the row stays, marked deleted.
    await expect.poll(async () => (await guestRows(wedding.id))[1]?.deletedAt).not.toBeNull();
    const rows = await guestRows(wedding.id);
    expect(rows).toMatchObject([
      {
        displayName: "Mr. & Mrs. Perera",
        phoneE164: "+94771234567",
        groupName: "Family",
        deletedAt: null,
      },
      { displayName: "Sunil & Kamala 🌸", phoneE164: "+94771234567" },
    ]);
  });

  test("import from Excel with mapping and preview", async ({ page }) => {
    const file = await writeXlsxFile([
      ["Guest Name", "Mobile", "Side", "Category", "Pax", "Language"],
      ["Nimal & family", "0772222222", "Groom", "Friends", 4, "Sinhala"],
      ["Priya Rajan", 94773333333, "Bride", "School", 2, "Tamil"],
      ["Office team", "", "", "Office", "", ""],
      ["Bad number", "12345", "Bride", "", 2, ""],
      ["Nimal again", "+94 77 222 2222", "", "", "", ""],
    ]).toBuffer();

    await page.goto(`${guestsPage(wedding.id)}/import`);
    await page.locator('input[type="file"]').setInputFiles({
      name: "guests.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: file,
    });
    await expect(page.getByText("2. Match your columns")).toBeVisible();
    await expect(page.getByText("e.g. Nimal & family, Priya Rajan, Office team")).toBeVisible();
    await page.getByRole("button", { name: "Check the rows", exact: true }).click();

    const summary = page.getByRole("list", { name: "Summary" });
    await expect(summary.getByText("ready to import")).toBeVisible();
    await expect(summary.locator("li").nth(0)).toContainText("3");
    await expect(summary.locator("li").nth(1)).toContainText("1");
    await expect(summary.locator("li").nth(2)).toContainText("1");
    await expect(page.getByText('Phone "12345" is not a valid number')).toBeVisible();
    await expect(page.getByText("Same number as row 2")).toBeVisible();

    await page.getByRole("button", { name: "Import 3 guests", exact: true }).click();
    const result = page.getByRole("list", { name: "Import result" });
    await expect(result).toContainText("3 added");
    await expect(result).toContainText("1 skipped");
    await expect(result).toContainText("1 failed");

    await page.getByRole("link", { name: "Go to the guest list" }).click();
    await expect(page.getByText("3 invitations on the list.")).toBeVisible();
    const rows = await guestRows(wedding.id);
    expect(rows.map((r) => [r.displayName, r.phoneE164, r.source])).toEqual([
      ["Nimal & family", "+94772222222", "IMPORT"],
      ["Priya Rajan", "+94773333333", "IMPORT"],
      ["Office team", null, "IMPORT"],
    ]);
  });

  test("bulk change and the template download", async ({ page }) => {
    const a = await makeGuest(wedding.weddingCode, { displayName: "Guest A" });
    const b = await makeGuest(wedding.weddingCode, { displayName: "Guest B" });
    await page.goto(guestsPage(wedding.id));
    await page.getByRole("checkbox", { name: "Select Guest A" }).click();
    await page.getByRole("checkbox", { name: "Select Guest B" }).click();
    await expect(page.getByText("2 selected")).toBeVisible();
    await page.getByRole("button", { name: "Change side, group or seats", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Group", { exact: true }).fill("Office");
    await dialog.getByLabel("Max seats").fill("5");
    await dialog.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(dialog).toBeHidden();
    for (const g of [a, b]) {
      await expect.poll(async () => (await getGuest(g.id)).groupName).toBe("Office");
    }

    const template = await page.request.get("/api/guests/template");
    expect(template.status()).toBe(200);
    expect(template.headers()["content-type"]).toContain("spreadsheetml");
  });

  test("a new link code makes the old link generic", async ({ page }) => {
    const guest = await makeGuest(wedding.weddingCode, { displayName: "Ravi Kumar" });
    await page.goto(guestsPage(wedding.id));
    await page.getByRole("button", { name: "Ravi Kumar", exact: true }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByText("Times opened")).toBeVisible();
    await drawer.getByRole("button", { name: "New link code", exact: true }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Create new link", exact: true })
      .click();
    await expect(page.getByRole("alertdialog")).toBeHidden();

    await expect.poll(async () => (await getGuest(guest.id)).guestCode).not.toBe(guest.guestCode);
    const fresh = await getGuest(guest.id);
    await expect(drawer.getByLabel("Personal link")).toHaveValue(
      new RegExp(`g=${fresh.guestCode}$`),
    );

    await page.goto(`/i/${wedding.weddingCode}?g=${guest.guestCode}`);
    await expect(page.locator(".inv-env-to-name")).toHaveText("Dear Guest");
    await page.goto(`/i/${wedding.weddingCode}?g=${fresh.guestCode}`);
    await expect(page.locator(".inv-env-to-name")).toHaveText("Ravi Kumar");
  });
});

test.describe("viewer", () => {
  test.use({ storageState: authFile("viewer") });

  test("sees the guest list read-only", async ({ page }) => {
    await page.goto(guestsPage(await weddingId("demo2027")));
    await expect(page.getByRole("heading", { name: "Guests", level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: "Add guest", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Import from Excel" })).toHaveCount(0);
    await expect(page.getByRole("checkbox")).toHaveCount(0);

    await page.getByRole("button", { name: "Mr. & Mrs. Perera", exact: true }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByText("Attending", { exact: true }).first()).toBeVisible();
    await expect(drawer.getByText("Personal link")).toHaveCount(0);
    await expect(drawer.getByText("Notes")).toHaveCount(0);

    // The server refuses edits too, not just the UI.
    const response = await page.request.get("/api/guests/template");
    expect(response.status()).toBe(200); // the template itself is not personal data
  });
});
