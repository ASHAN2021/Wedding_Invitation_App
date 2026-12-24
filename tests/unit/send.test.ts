import { describe, expect, it } from "vitest";

import { renderTemplate } from "@/lib/messages/render";
import {
  messageLang,
  pickTemplate,
  templateValues,
  type TemplateWedding,
} from "@/lib/messages/values";
import { DEFAULT_TEMPLATES } from "@/lib/wedding-defaults";
import { waMeUrl } from "@/lib/whatsapp/wame";

const wedding: TemplateWedding = {
  brideShortName: "Nethmi",
  groomShortName: "Kasun",
  // 20 March 2027, 09:30 in Colombo (UTC+5:30)
  startAt: new Date("2027-03-20T04:00:00Z"),
  timezone: "Asia/Colombo",
  venueName: "Cinnamon Grand",
  hallName: "Lotus Ballroom",
  rsvpDeadline: new Date("2027-03-01T18:29:00Z"),
  defaultLang: "EN",
  enabledLangs: ["EN", "SI"],
};
const link = "https://example.com/i/demo2027?g=abc123def456";

describe("waMeUrl", () => {
  it("uses the number without + and encodes the whole message", () => {
    const text = "Dear Nimal & family,\nopen: https://x.test/i/a?g=b #1 ❤️";
    const url = waMeUrl("+94771234567", text);
    expect(url.startsWith("https://wa.me/94771234567?text=")).toBe(true);
    expect(decodeURIComponent(url.split("?text=")[1] ?? "")).toBe(text);
    expect(url).not.toMatch(/[ \n&#]text|[ \n#]/);
    expect(url).toContain("%26"); // & inside the message must not end the query
  });

  it("lets WhatsApp ask for the chat when there is no number", () => {
    expect(waMeUrl(null, "Hi")).toBe("https://wa.me/?text=Hi");
  });
});

describe("templateValues", () => {
  it("formats date, time, venue and deadline in Colombo time", () => {
    const v = templateValues(wedding, "Nimal & family", link, "EN");
    expect(v).toMatchObject({
      guest_name: "Nimal & family",
      bride_name: "Nethmi",
      groom_name: "Kasun",
      date: "Saturday, 20 March 2027",
      venue: "Cinnamon Grand, Lotus Ballroom",
      link,
      rsvp_deadline: "1 March 2027",
    });
    expect(v.time).toMatch(/^9:30\s?am$/i);
  });

  it("writes Sinhala and Tamil dates in that language", () => {
    expect(templateValues(wedding, "x", link, "SI").date).toMatch(/2027/);
    expect(templateValues(wedding, "x", link, "SI").date).not.toMatch(/March/);
    expect(templateValues(wedding, "x", link, "TA").date).not.toMatch(/March/);
  });

  it("leaves the deadline empty when there is none", () => {
    expect(templateValues({ ...wedding, rsvpDeadline: null }, "x", link, "EN").rsvp_deadline).toBe(
      "",
    );
  });
});

describe("messageLang and pickTemplate", () => {
  it("uses the guest's language only when the wedding offers it", () => {
    expect(messageLang(wedding, "SI")).toBe("SI");
    expect(messageLang(wedding, "TA")).toBe("EN");
    expect(messageLang(wedding, null)).toBe("EN");
  });

  it("falls back from the guest language to the default language to the built-in text", () => {
    const saved = { INVITE: { EN: "Hello {guest_name}", SI: "  " } };
    expect(pickTemplate(saved, "INVITE", "SI", "EN")).toBe("Hello {guest_name}");
    expect(pickTemplate(saved, "REMINDER", "SI", "EN")).toBe(DEFAULT_TEMPLATES.REMINDER.SI);
  });

  it("renders a full message per language with no placeholders left", () => {
    for (const lang of ["EN", "SI", "TA"] as const) {
      const text = renderTemplate(
        pickTemplate({}, "INVITE", lang, "EN"),
        templateValues(wedding, "Nimal & family", link, lang),
      );
      expect(text).toContain("Nimal & family");
      expect(text).toContain(link);
      expect(text).not.toMatch(/\{[a-z_]+\}/);
    }
  });
});

describe("WhatsApp provider", () => {
  it("defaults to wa.me links and keeps the Cloud API as a clear stub", async () => {
    const { getWhatsAppProvider, ProviderNotAvailableError } =
      await import("@/lib/whatsapp/provider");
    const before = process.env.WHATSAPP_PROVIDER;
    try {
      delete process.env.WHATSAPP_PROVIDER;
      expect(getWhatsAppProvider()).toMatchObject({ name: "wame", automatic: false });
      process.env.WHATSAPP_PROVIDER = "cloud_api";
      const cloud = getWhatsAppProvider();
      expect(cloud).toMatchObject({ name: "cloud_api", automatic: true });
      await expect(
        cloud.send({ to: "+94771234567", templateName: "invite", lang: "en", params: [] }),
      ).rejects.toBeInstanceOf(ProviderNotAvailableError);
    } finally {
      if (before === undefined) delete process.env.WHATSAPP_PROVIDER;
      else process.env.WHATSAPP_PROVIDER = before;
    }
  });
});
