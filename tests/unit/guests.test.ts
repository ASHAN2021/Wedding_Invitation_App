import { describe, expect, it } from "vitest";
import writeXlsxFile from "write-excel-file/node";

import { checkImportRows, guessMapping, parseLang, parseSide } from "@/lib/guests/import";
import { cleanName } from "@/lib/guests/labels";
import { guestTemplateXlsx, readGuestFile } from "@/lib/guests/spreadsheet";
import { guestListParamsSchema, guestValuesSchema } from "@/lib/validation/guests";

const enc = (text: string) => new TextEncoder().encode(text);

describe("guessMapping", () => {
  it("matches the template headers", () => {
    expect(
      guessMapping(["Name", "WhatsApp number", "Side", "Group", "Max seats", "Language", "Notes"]),
    ).toEqual({ displayName: 0, phone: 1, side: 2, groupName: 3, maxSeats: 4, lang: 5, notes: 6 });
  });

  it("understands common variations and ignores unknown columns", () => {
    expect(guessMapping(["#", "Guest Name", "Mobile No.", "Category", "PAX", "Remarks"])).toEqual({
      displayName: 1,
      phone: 2,
      groupName: 3,
      maxSeats: 4,
      notes: 5,
    });
  });

  it("never maps one column twice", () => {
    const m = guessMapping(["Name", "Phone number"]);
    expect(m.displayName).toBe(0);
    expect(m.phone).toBe(1);
  });
});

describe("parseSide / parseLang", () => {
  it("reads sides in any case, short forms and blank", () => {
    expect(parseSide("Bride")).toBe("BRIDE");
    expect(parseSide("g")).toBe("GROOM");
    expect(parseSide("")).toBe("BOTH");
    expect(parseSide("uncle")).toBeNull();
  });
  it("reads languages; blank is the wedding default", () => {
    expect(parseLang("Sinhala")).toBe("SI");
    expect(parseLang("ta")).toBe("TA");
    expect(parseLang("")).toBeNull();
    expect(parseLang("French")).toBeUndefined();
  });
});

describe("checkImportRows", () => {
  const mapping = { displayName: 0, phone: 1, side: 2, maxSeats: 3, lang: 4 };
  const existing = new Map([["+94771111111", "Mr. & Mrs. Perera"]]);
  const rows = [
    ["Nimal & family", "0772222222", "Groom", "4", "Sinhala"],
    ["Amali", "", "", "", ""],
    ["", "0773333333", "Bride", "2", ""],
    ["Bad phone", "12", "Bride", "30", "French"],
    ["Same as list", "+94 77 111 1111", "Bride", "", ""],
    ["Same as row 2", "772222222", "", "", ""],
    ["", "", "", "", ""],
  ];
  const check = checkImportRows(rows, mapping, { defaultMaxSeats: 2, existing });

  it("parses good rows with defaults and drops blank rows", () => {
    expect(check.results).toHaveLength(6);
    expect(check.results[0]).toMatchObject({
      row: 2,
      guest: {
        displayName: "Nimal & family",
        phoneE164: "+94772222222",
        side: "GROOM",
        maxSeats: 4,
        lang: "SI",
      },
      duplicateOf: null,
    });
    expect(check.results[1]?.guest).toMatchObject({
      side: "BOTH",
      maxSeats: 2,
      lang: null,
      phoneE164: null,
    });
  });

  it("lists every problem in a row", () => {
    expect(check.results[2]?.errors).toEqual(["Name is missing"]);
    expect(check.results[3]?.errors).toHaveLength(3);
    expect(check.results[3]?.guest).toBeNull();
  });

  it("flags numbers already on the list or earlier in the file", () => {
    expect(check.results[4]?.duplicateOf).toBe("Mr. & Mrs. Perera");
    expect(check.results[5]?.duplicateOf).toBe("row 2");
    expect(check).toMatchObject({ valid: 2, invalid: 2, duplicates: 2 });
  });
});

describe("guest form", () => {
  const base = {
    displayName: "  Mr.  &  Mrs.\tPerera ",
    phone: "",
    side: "BOTH" as const,
    groupName: "",
    maxSeats: 2,
    lang: "" as const,
    notes: "",
  };
  it("tidies names and keeps emoji", () => {
    expect(guestValuesSchema.parse(base).displayName).toBe("Mr. & Mrs. Perera");
    expect(cleanName("Anjali 🌸 Mendis")).toBe("Anjali 🌸 Mendis");
  });
  it("checks phone and seats", () => {
    expect(guestValuesSchema.safeParse({ ...base, phone: "0771234567" }).success).toBe(true);
    expect(guestValuesSchema.safeParse({ ...base, phone: "12345" }).success).toBe(false);
    expect(guestValuesSchema.safeParse({ ...base, maxSeats: 21 }).success).toBe(false);
    expect(guestValuesSchema.safeParse({ ...base, displayName: "   " }).success).toBe(false);
  });
  it("falls back to defaults for odd list URLs", () => {
    expect(guestListParamsSchema.parse({ sort: "evil", page: "-3", side: "LEFT" })).toMatchObject({
      sort: "created",
      page: 1,
      side: undefined,
      q: "",
    });
  });
});

describe("readGuestFile", () => {
  it("reads the downloadable template back", async () => {
    const table = await readGuestFile(new Uint8Array(await guestTemplateXlsx()));
    expect(table.headers[0]).toBe("Name");
    expect(table.rows).toHaveLength(2);
    expect(table.rows[0]?.[4]).toBe("2");
  });

  it("keeps phone numbers typed as Excel numbers intact", async () => {
    const file = await writeXlsxFile([
      ["Name", "Phone"],
      ["Nimal", 94771234567],
    ]).toBuffer();
    const table = await readGuestFile(new Uint8Array(file));
    expect(table.rows[0]).toEqual(["Nimal", "94771234567"]);
  });

  it("reads CSV with a byte-order mark, quotes and Sinhala text", async () => {
    const table = await readGuestFile(
      enc('\uFEFFName,Phone\r\n"Perera, Sunil",0771234567\r\nනිමල්,\r\n'),
    );
    expect(table.headers).toEqual(["Name", "Phone"]);
    expect(table.rows).toEqual([
      ["Perera, Sunil", "0771234567"],
      ["නිමල්", ""],
    ]);
  });

  it("refuses empty and header-only files", async () => {
    await expect(readGuestFile(enc(""))).rejects.toThrow(/empty/);
    await expect(readGuestFile(enc("Name,Phone\n"))).rejects.toThrow(/no guests/);
  });
});
