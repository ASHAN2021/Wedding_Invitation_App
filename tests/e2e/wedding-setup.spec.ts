import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";

import { authFile } from "./helpers";

/**
 * Section 15.2: an admin creates a wedding, fills in the setup, uploads a photo and publishes.
 * Runs as one serial flow on a fresh wedding so the demo wedding is not changed.
 */
test.describe.configure({ mode: "serial" });
test.use({ storageState: authFile("admin") });

let setupUrl = "";

const saved = (page: Page) =>
  expect(page.getByText("Saved", { exact: true }).first()).toBeVisible();

async function save(page: Page) {
  await page.getByRole("button", { name: "Save changes" }).click();
  await saved(page);
  await expect(
    page.getByText("All changes saved.").or(page.getByText(/^Last saved by/)),
  ).toBeVisible();
}

async function photo(width: number, height: number, color: string) {
  return sharp({ create: { width, height, channels: 3, background: color } })
    .jpeg()
    .toBuffer();
}

test("create a wedding to set up", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "New wedding" }).click();
  await page.getByLabel("Groom's name").fill(`Setup${Date.now()}`);
  await page.getByLabel("Bride's name").fill("Bride");
  await page.getByLabel("Wedding date").fill("2027-12-11");
  await page.getByRole("button", { name: "Create wedding" }).click();
  await expect(page).toHaveURL(/\/admin\/weddings\/[a-z0-9]+$/);
  setupUrl = `${new URL(page.url()).pathname}/setup`;
});

test("couple & family: names, seal initials, phone", async ({ page }) => {
  await page.goto(setupUrl);
  await expect(page).toHaveURL(/\/setup\/couple$/);
  await page.getByLabel("Groom's full name").fill("Kavindu Jayasuriya");
  await page.getByLabel("Bride's full name").fill("Dilini Wickramasinghe");
  await page.getByLabel("Groom's short name").fill("Kavindu");
  await page.getByLabel("Bride's short name").fill("Dilini");
  await page.getByRole("button", { name: "Fill from short names" }).click();
  await expect(page.getByLabel("Initials on the wax seal")).toHaveValue("K & D");

  const phone = page.getByLabel("Groom's phone");
  await phone.fill("077 12x");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/Enter a valid phone number/).first()).toBeVisible();
  await phone.fill("0771234567");
  await phone.blur();
  await expect(phone).toHaveValue("+94771234567");
  await page.getByLabel("Blessing line").fill("With the blessings of our parents");
  await save(page);

  await page.reload();
  await expect(page.getByLabel("Groom's short name")).toHaveValue("Kavindu");
  await expect(page.getByLabel("Groom's phone")).toHaveValue("+94 77 123 4567");
});

test("date & venue: reads coordinates from a Google Maps link", async ({ page }) => {
  await page.goto(`${setupUrl}/venue`);
  await page.getByLabel("Venue / hotel").fill("Galle Face Hotel");
  await page.getByLabel("End time (optional)").fill("15:30");
  await page.getByLabel("Google Maps link").fill("https://www.google.com/maps/@6.9201,79.8452,17z");
  await page.getByLabel("Google Maps link").blur();
  await expect(page.getByLabel("Latitude")).toHaveValue("6.920100");
  await expect(page.getByLabel("Longitude")).toHaveValue("79.845200");
  await save(page);
});

test("timeline: add the Poruwa ceremony", async ({ page }) => {
  await page.goto(`${setupUrl}/timeline`);
  await page.getByRole("button", { name: "Add the first event" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Poruwa ceremony");
  await dialog.getByLabel("Start").fill("09:41");
  await dialog.getByRole("radio", { name: "Poruwa" }).click();
  await dialog.getByLabel(/This is the Poruwa ceremony/).check();
  await dialog.getByRole("button", { name: "Add event" }).click();
  await expect(page.getByText("Event added")).toBeVisible();
  const row = page.getByRole("listitem").filter({ hasText: "Poruwa ceremony" });
  await expect(row).toContainText("9:41 am");
  await expect(row.getByText("Poruwa", { exact: true })).toBeVisible();
});

test("photos: upload and crop the main photo, add a gallery photo", async ({ page }) => {
  await page.goto(`${setupUrl}/photos`);
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "couple.jpg",
      mimeType: "image/jpeg",
      buffer: await photo(1200, 900, "#c08080"),
    });
  await page.getByRole("button", { name: "Use this crop" }).click();
  await expect(page.getByText("Main couple photo saved")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("img", { name: "Main couple photo" })).toBeVisible();

  await page.locator('input[type="file"][multiple]').setInputFiles({
    name: "gallery.jpg",
    mimeType: "image/jpeg",
    buffer: await photo(1000, 800, "#8090c0"),
  });
  await expect(page.getByText("1 photo added")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Gallery (1 / 20)")).toBeVisible();

  // The stored file is served as WebP from /uploads.
  const src = await page.getByRole("img", { name: "Gallery photo 1" }).getAttribute("src");
  const url = decodeURIComponent(src!.match(/url=([^&]+)/)?.[1] ?? src!);
  const res = await page.request.get(url);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/webp");

  // A non-image is refused by the server even when named .jpg.
  await page.locator('input[type="file"][multiple]').setInputFiles({
    name: "fake.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("<html>not a photo</html>"),
  });
  await expect(page.getByText(/not a JPG, PNG, WebP or HEIC/)).toBeVisible({ timeout: 30_000 });
});

test("music, theme, texts, RSVP and message templates save", async ({ page }) => {
  await page.goto(`${setupUrl}/music`);
  await page.getByRole("radio", { name: "String Romance" }).click();
  await page.getByLabel("Start at (seconds)").fill("5");
  await save(page);

  await page.goto(`${setupUrl}/theme`);
  await page.getByRole("radio", { name: /Royal Maroon/ }).click();
  await page.getByLabel("Countdown").click();
  await save(page);
  await page.reload();
  await expect(page.getByRole("radio", { name: /Royal Maroon/ })).toHaveAttribute(
    "aria-checked",
    "true",
  );

  await page.goto(`${setupUrl}/texts`);
  await page.getByLabel("සිංහල").check();
  await page.getByRole("radio", { name: "සිංහල" }).click();
  await expect(page.getByRole("textbox", { name: "Welcome text" })).toHaveValue(/ආරාධනා/);
  await save(page);

  await page.goto(`${setupUrl}/rsvp`);
  await page.getByLabel("Reply by (date)").fill("2027-12-01");
  await page.getByLabel("Time", { exact: true }).fill("18:00");
  await page.getByLabel("Meal preference").click();
  await page.getByRole("button", { name: "Add meal option" }).click();
  await page.getByRole("button", { name: "Add meal option" }).click();
  await page.getByLabel("Choice 1 (EN)").fill("Vegetarian");
  await page.getByLabel("Choice 2 (EN)").fill("Non-vegetarian");
  await page.getByRole("button", { name: "Add question" }).click();
  await page
    .getByRole("textbox", { name: "Question", exact: true })
    .fill("Will you need transport?");
  await save(page);

  await page.goto(`${setupUrl}/messages`);
  await expect(
    page.getByText(/Dear Nimal & family, with great joy/).filter({ visible: true }),
  ).toBeVisible();
  await page.getByLabel("Message").fill("Hi {guest_name}! {link} {oops}");
  await expect(page.getByText("Not recognised: {oops}")).toBeVisible();
  await page.getByLabel("Message").fill("Hi {guest_name}! See {link}");
  await save(page);
});

test("publish: checklist is complete, publish and set a custom link", async ({ page }) => {
  await page.goto(`${setupUrl}/publish`);
  await expect(page.getByText("Main couple photo: done")).toBeAttached();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText(/^Published\./)).toBeVisible();
  await expect(page.getByRole("button", { name: "Unpublish" })).toBeVisible();

  await page.getByLabel("Custom link name (optional)").fill("demo2027"); // another wedding's code
  await page.getByRole("button", { name: "Save link name" }).click();
  await expect(
    page.getByText("That link name is already taken. Try another.").first(),
  ).toBeVisible();
  const slug = `e2e-${Date.now()}`;
  await page.getByLabel("Custom link name (optional)").fill(slug);
  await page.getByRole("button", { name: "Save link name" }).click();
  await expect(page.getByText(`/i/${slug}`)).toBeVisible();
});

test("publishing is refused while the checklist is incomplete", async ({ page }) => {
  // The demo's second wedding (Ruwan & Sanduni) has no photo, venue or events.
  await page.goto("/admin");
  await page.getByRole("link", { name: "Ruwan & Sanduni", exact: true }).click();
  await page.waitForURL(/\/admin\/weddings\/[a-z0-9]+$/);
  await page.goto(`${new URL(page.url()).pathname}/setup/publish`);
  await expect(page.getByText("Main couple photo: missing")).toBeAttached();
  await expect(page.getByRole("button", { name: "Publish", exact: true })).toBeDisabled();
});
