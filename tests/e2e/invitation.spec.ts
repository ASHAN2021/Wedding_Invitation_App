import { expect, type Page, test } from "@playwright/test";

import { authFile } from "./helpers";

/**
 * Phase 4: the guest invitation page (Sections 5 and 7) against the seeded demo wedding
 * "Kasun & Nethmi" (code demo2027, custom link kasun-nethmi) and its guest "Nimal & family".
 */
const GUEST_LINK = "/i/demo2027?g=demoguest001";

async function openEnvelope(page: Page) {
  const seal = page.getByRole("button", { name: "Open the invitation" });
  await expect(seal).toBeEnabled();
  await seal.click();
  await expect(page.getByRole("heading", { level: 1, name: /Kasun/ })).toBeVisible();
}

test.describe("guest invitation", () => {
  test("personal link: envelope, opening, greeting and sections", async ({ page }) => {
    const response = await page.goto(GUEST_LINK);
    expect(response?.headers()["x-robots-tag"]).toContain("noindex");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      "Kasun & Nethmi are getting married",
    );

    // Envelope addressed to the guest; the invitation underneath is inert until opened.
    await expect(page.locator(".inv-env-to-name")).toHaveText("Nimal & family");
    await expect(page.getByText("Tap the seal to open")).toBeVisible();
    await openEnvelope(page);
    await expect(page.locator(".inv-gate")).toHaveCount(0);

    await expect(page.locator(".inv-for-name")).toHaveText("Nimal & family");
    await expect(page.getByText("Saturday, 20 March 2027")).toBeVisible();
    for (const heading of ["Counting down", "Poruwa ceremony", "The programme", "Our moments"]) {
      await expect(page.getByRole("heading", { level: 2, name: heading })).toBeAttached();
    }
    await expect(page.getByText("We have reserved 4 seats for you")).toBeAttached();
    // Countdown runs on the client.
    await expect(page.locator(".inv-countdown-value").first()).not.toHaveText("–");
    // Music starts on the tap (the button appears once started).
    await expect(page.getByRole("button", { name: /music/i })).toBeVisible();
    await expect(page.getByRole("link", { name: "Get directions" })).toHaveAttribute(
      "href",
      /google\.com\/maps\/dir/,
    );
  });

  test("language switch shows Sinhala and is remembered", async ({ page }) => {
    await page.goto(GUEST_LINK);
    await openEnvelope(page);
    await page.getByRole("button", { name: "සිංහල" }).click();
    await expect(page.locator(".inv")).toHaveAttribute("data-lang", "SI");
    await expect(page.locator("html")).toHaveAttribute("lang", "si");
    await expect(page.getByRole("heading", { name: "වැඩසටහන" })).toBeAttached();
    await expect(page.getByRole("heading", { name: "The programme" })).toBeHidden();

    // Returning visitor: language kept, and a "Skip" link opens straight away.
    await page.reload();
    await expect(page.locator(".inv")).toHaveAttribute("data-lang", "SI");
    await page.getByRole("button", { name: "මඟ හරින්න" }).click();
    await expect(page.locator(".inv-gate")).toHaveCount(0);
  });

  test("gallery lightbox opens, moves and closes", async ({ page }) => {
    await page.goto(GUEST_LINK);
    await openEnvelope(page);
    await page.getByRole("button", { name: "Open photo 1 of 6" }).click();
    const dialog = page.locator("dialog.inv-lightbox");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(".inv-lightbox-count")).toHaveText("1 / 6");
    await dialog.getByRole("button", { name: "Next photo" }).click();
    await expect(dialog.locator(".inv-lightbox-count")).toHaveText("2 / 6");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  test("add to calendar: Google link and .ics file", async ({ page, request }) => {
    await page.goto(GUEST_LINK);
    await openEnvelope(page);
    await page.getByRole("button", { name: "Add to calendar" }).click();
    const google = page.getByRole("link", { name: "Google Calendar" });
    await expect(google).toBeVisible();
    const href = new URL((await google.getAttribute("href")) ?? "");
    expect(href.searchParams.get("dates")).toBe("20270320T040000Z/20270320T103000Z");
    expect(href.searchParams.get("details")).toContain("?g=demoguest001");

    const ics = await request.get("/api/calendar/kasun-nethmi?g=demoguest001&lang=EN&all=1");
    expect(ics.headers()["content-type"]).toContain("text/calendar");
    const body = await ics.text();
    expect(body).toContain("BEGIN:VEVENT");
    expect(body).toContain("SUMMARY:Wedding of Kasun & Nethmi");
    expect(body).toContain("TRIGGER:-P1D");
    expect(body.split("BEGIN:VEVENT").length).toBeGreaterThan(2);
  });

  test("generic link: no guest data, 'Dear Guest'", async ({ page }) => {
    // A malformed or unknown code never reveals another guest (Section 5).
    await page.goto("/i/kasun-nethmi?g=notarealcode");
    // Every language is in the page; only the active one is visible.
    await expect(
      page.locator(".inv-env-to-name").getByText("Dear Guest", { exact: true }),
    ).toBeVisible();
    await openEnvelope(page);
    await expect(page.getByText(/reserved/)).toHaveCount(0);
  });

  test("unknown and draft weddings show friendly pages", async ({ page }) => {
    await page.goto("/i/nosuchwedding");
    await expect(
      page.getByRole("heading", { name: "We couldn't find this invitation" }),
    ).toBeVisible();
    await page.goto("/i/demo2028");
    await expect(
      page.getByRole("heading", { name: "This invitation is not available yet" }),
    ).toBeVisible();
  });

  test("link preview image is generated", async ({ request }) => {
    const res = await request.get("/i/demo2027/opengraph-image");
    // The file route may carry a hash suffix; fall back to reading it from the page.
    if (res.status() === 404) {
      const html = await (await request.get(GUEST_LINK)).text();
      const og = /property="og:image" content="([^"]+)"/.exec(html)?.[1];
      expect(og).toBeTruthy();
      const image = await request.get(new URL(og!.replaceAll("&amp;", "&")).pathname);
      expect(image.headers()["content-type"]).toBe("image/png");
      return;
    }
    expect(res.headers()["content-type"]).toBe("image/png");
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("no petals, and the envelope simply fades", async ({ page }) => {
      await page.goto(GUEST_LINK);
      await expect(page.locator(".inv-particles")).toBeHidden();
      await openEnvelope(page);
      await expect(page.locator(".inv-gate")).toHaveCount(0, { timeout: 2000 });
    });
  });
});

test.describe("admin preview", () => {
  test.use({ storageState: authFile("admin") });

  test("phone-frame preview, also for a draft", async ({ page }) => {
    await page.goto("/admin");
    await page.getByRole("link", { name: "Ruwan & Sanduni", exact: true }).click();
    await page.waitForURL(/\/admin\/weddings\/[a-z0-9]+$/);
    // The sidebar is a drawer on phones, so go straight to the page.
    await page.goto(`${page.url()}/preview`);
    await expect(page.getByRole("heading", { name: "Preview", level: 1 })).toBeVisible();

    const frame = page.frameLocator('iframe[title="Invitation preview"]');
    await expect(frame.getByText("Preview · nothing is recorded")).toBeVisible();
    await expect(frame.locator(".inv-env-to-name")).toHaveText("Nimal & family");
    await frame.getByRole("button", { name: "Open the invitation" }).click();
    await expect(frame.getByRole("heading", { level: 1, name: /Ruwan/ })).toBeVisible();
  });
});
