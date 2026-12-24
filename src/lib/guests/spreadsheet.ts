import "server-only";

import Papa from "papaparse";
import { readSheet } from "read-excel-file/node";
import writeXlsxFile, { type Row } from "write-excel-file/node";

import { ActionError } from "@/lib/result";

import { MAX_IMPORT_COLUMNS, MAX_IMPORT_ROWS } from "./import";

export interface SheetTable {
  headers: string[];
  rows: string[][];
}

const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04]; // .xlsx files are zip archives

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "boolean") return value ? "yes" : "no";
  // Large numbers (phone numbers typed as numbers) must not turn into 7.7e+8.
  if (typeof value === "number") return Number.isInteger(value) ? value.toFixed(0) : String(value);
  return String(value).trim();
}

/**
 * Read an uploaded .xlsx (first sheet) or .csv into a header row and data rows of text. The file
 * type is decided by its bytes, not its name.
 */
export async function readGuestFile(bytes: Uint8Array): Promise<SheetTable> {
  const isXlsx = ZIP_MAGIC.every((b, i) => bytes[i] === b);
  let data: unknown[][];
  if (isXlsx) {
    try {
      data = await readSheet(Buffer.from(bytes));
    } catch {
      throw new ActionError("That Excel file could not be read. Save it again as .xlsx or .csv.");
    }
  } else {
    const text = new TextDecoder("utf-8").decode(bytes).replace(/^\uFEFF/, "");
    if (text.includes("\u0000")) {
      throw new ActionError(
        "Upload an Excel (.xlsx) or CSV file. Old .xls files are not supported.",
      );
    }
    const parsed = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" });
    data = parsed.data;
  }

  const table = data
    .map((row) => row.slice(0, MAX_IMPORT_COLUMNS).map(cellText))
    .filter((row) => row.some((c) => c !== ""));
  const [headers, ...rows] = table;
  if (!headers) throw new ActionError("The file is empty.");
  if (rows.length === 0) throw new ActionError("The file has a header row but no guests.");
  if (rows.length > MAX_IMPORT_ROWS) {
    throw new ActionError(
      `The file has ${rows.length} rows; import at most ${MAX_IMPORT_ROWS} at a time.`,
    );
  }
  const width = Math.max(headers.length, ...rows.map((r) => r.length));
  const pad = (r: string[]) => [...r, ...Array<string>(width - r.length).fill("")];
  return { headers: pad(headers), rows: rows.map(pad) };
}

const TEMPLATE_HEADERS = [
  "Name",
  "WhatsApp number",
  "Side",
  "Group",
  "Max seats",
  "Language",
  "Notes",
];

/** The downloadable import template, with two example rows. */
export async function guestTemplateXlsx(): Promise<Buffer> {
  const header: Row = TEMPLATE_HEADERS.map((value) => ({
    value,
    fontWeight: "bold" as const,
    backgroundColor: "#F3EBDD",
  }));
  const examples: Row[] = [
    ["Mr. & Mrs. Perera", "077 123 4567", "Bride", "Family", 2, "English", ""],
    ["Nimal & family", "+44 7911 123456", "Groom", "Friends", 4, "Sinhala", "Lives in London"],
  ];
  return writeXlsxFile([header, ...examples], {
    sheet: "Guests",
    columns: [
      { width: 28 },
      { width: 20 },
      { width: 10 },
      { width: 14 },
      { width: 11 },
      { width: 12 },
      { width: 30 },
    ],
    stickyRowsCount: 1,
  }).toBuffer();
}
