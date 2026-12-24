import { describe, expect, it } from "vitest";

import { renderTemplate, unknownPlaceholders } from "@/lib/messages/render";
import { DEFAULT_TEMPLATES, LANGS } from "@/lib/wedding-defaults";

const values = {
  guest_name: "Nimal & family",
  bride_name: "Nethmi",
  groom_name: "Kasun",
  date: "Sat, 20 Mar 2027",
  time: "10:12 am",
  venue: "Cinnamon Grand",
  link: "https://example.com/i/demo2027?g=demoguest001",
  rsvp_deadline: "Mon, 1 Mar 2027",
};

describe("renderTemplate", () => {
  it("fills every placeholder", () => {
    expect(
      renderTemplate(
        "{guest_name}|{bride_name}|{groom_name}|{date}|{time}|{venue}|{link}|{rsvp_deadline}",
        values,
      ),
    ).toBe(
      "Nimal & family|Nethmi|Kasun|Sat, 20 Mar 2027|10:12 am|Cinnamon Grand|https://example.com/i/demo2027?g=demoguest001|Mon, 1 Mar 2027",
    );
  });

  it("leaves no placeholders in the default templates, in all three languages", () => {
    for (const kind of ["INVITE", "REMINDER", "UPDATE"] as const) {
      for (const lang of LANGS) {
        const out = renderTemplate(DEFAULT_TEMPLATES[kind][lang], values);
        expect(out).not.toMatch(/\{[a-z_]+\}/);
        expect(out).toContain(values.link);
      }
    }
  });

  it("drops missing values and tidies the spaces left behind", () => {
    expect(renderTemplate("on {date} at {venue} .", { date: "Sat" })).toBe("on Sat at.");
    expect(renderTemplate("Hi {guest_name}, welcome", {})).toBe("Hi, welcome");
  });

  it("keeps unknown tokens so typos are visible", () => {
    expect(renderTemplate("Hi {guest}", values)).toBe("Hi {guest}");
    expect(unknownPlaceholders("Hi {guest} {link} {Date}")).toEqual(["guest"]);
  });

  it("keeps Sinhala and Tamil text intact", () => {
    expect(renderTemplate("හිතවත් {guest_name}", { guest_name: "නිමල්" })).toBe("හිතවත් නිමල්");
    expect(renderTemplate("அன்புள்ள {guest_name}", { guest_name: "நிமல்" })).toBe("அன்புள்ள நிமல்");
  });
});
