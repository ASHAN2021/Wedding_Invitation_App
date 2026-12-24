import "server-only";

import Papa from "papaparse";
import writeXlsxFile, { type Row } from "write-excel-file/node";

import { INVITE_STATUS_LABEL, RSVP_STATUS_LABEL, SIDE_LABEL } from "@/lib/guests/labels";
import { utcToZonedParts } from "@/lib/time";

import type { RsvpRow } from "./admin";
import { answerText, type RsvpLabels } from "./answers";
import type { DashSummary } from "./dashboard";

type Cell = string | number | null;

const when = (iso: string | null, timeZone: string): string => {
  if (!iso) return "";
  const p = utcToZonedParts(new Date(iso), timeZone);
  return `${p.date} ${p.time}`;
};

/** The guest list with replies as a table: header row first (Section 6.6 export). */
export function rsvpTable(
  rows: readonly RsvpRow[],
  labels: RsvpLabels,
  timeZone: string,
): Cell[][] {
  const mealLabel = new Map(labels.meals.map((m) => [m.key, m.label]));
  const header = [
    "Guest",
    "Phone",
    "Side",
    "Group",
    "Seats offered",
    "Invite",
    "RSVP",
    "Coming",
    ...(labels.meals.length > 0 ? ["Meal"] : []),
    "Dietary notes",
    "Wishes",
    ...labels.questions.map((q) => q.label),
    "Replied",
    "Last updated",
    "Updated by",
  ];
  const body = rows.map((r) => {
    const replied = r.rsvpStatus !== "NO_REPLY";
    return [
      r.displayName,
      r.phoneE164 ?? "",
      SIDE_LABEL[r.side],
      r.groupName ?? "",
      r.maxSeats,
      INVITE_STATUS_LABEL[r.inviteStatus],
      RSVP_STATUS_LABEL[r.rsvpStatus],
      replied ? r.peopleCount : null,
      ...(labels.meals.length > 0
        ? [r.mealChoice ? (mealLabel.get(r.mealChoice) ?? r.mealChoice) : ""]
        : []),
      r.dietaryNotes ?? "",
      r.wishesMessage ?? "",
      ...labels.questions.map((q) => answerText(q, r.answers[q.id])),
      when(r.repliedAt, timeZone),
      when(r.updatedAt, timeZone),
      r.changedBy === "ADMIN" ? "Admin" : r.changedBy === "GUEST" ? "Guest" : "",
    ];
  });
  return [header, ...body];
}

/** The key numbers as label/value rows, with small tables for sides, groups, meals and questions. */
export function summaryTable(s: DashSummary, labels: RsvpLabels, title: string): Cell[][] {
  const rows: Cell[][] = [
    [title, null],
    [],
    ["Invitations", s.invites],
    ["Seats offered", s.seatsOffered],
    ["Replied", s.replied],
    ["Attending (invitations)", s.attending],
    ["Not attending", s.notAttending],
    ["Maybe", s.maybe],
    ["No reply", s.noReply],
    ["Headcount (people attending)", s.headcount],
    ["People on maybe replies", s.maybePeople],
    ["Opened but no reply", s.openedNoReply],
    ["Not opened", s.notOpened],
    [],
    ["Side", "Invitations", "Headcount", "Maybe people"],
    ...s.bySide.map((r) => [SIDE_LABEL[r.side], r.invites, r.headcount, r.maybePeople]),
    [],
    ["Group", "Invitations", "Headcount", "Maybe people"],
    ...s.byGroup.map((r) => [r.group ?? "(no group)", r.invites, r.headcount, r.maybePeople]),
  ];
  if (labels.meals.length > 0) {
    const label = new Map(labels.meals.map((m) => [m.key, m.label]));
    rows.push([], ["Meal", "Invitations", "People"]);
    for (const m of s.meals) rows.push([label.get(m.key) ?? m.key, m.invites, m.people]);
  }
  for (const q of labels.questions) {
    const counts = s.questions.find((x) => x.id === q.id);
    if (!counts) continue;
    rows.push([], [q.label, "Answers"]);
    if (q.type === "TEXT") rows.push(["Answered", counts.answered]);
    for (const c of counts.counts) {
      const name =
        q.type === "YES_NO"
          ? c.key === "yes"
            ? "Yes"
            : "No"
          : (q.options.find((o) => o.key === c.key)?.label ?? c.key);
      rows.push([name, c.count]);
    }
  }
  return rows;
}

const bold = (row: Cell[]): Row =>
  row.map((value) =>
    value === null
      ? null
      : typeof value === "number"
        ? { value, fontWeight: "bold" as const }
        : { value, fontWeight: "bold" as const },
  );

export async function rsvpXlsx(list: Cell[][], summary: Cell[][]): Promise<Buffer> {
  const [header = [], ...body] = list;
  // Table headings in the summary sheet: a row that starts a block (after a blank row).
  const summaryRows: Row[] = summary.map((row, i) =>
    i === 0 || (i > 0 && summary[i - 1]?.length === 0 && row.length > 2) ? bold(row) : row,
  );
  return writeXlsxFile([
    {
      sheet: "Guests",
      data: [bold(header), ...body],
      columns: header.map((_, i) => ({ width: i === 0 ? 28 : i === 10 ? 40 : 16 })),
      stickyRowsCount: 1,
    },
    {
      sheet: "Summary",
      data: summaryRows,
      columns: [{ width: 32 }, { width: 14 }, { width: 14 }, { width: 14 }],
    },
  ]).toBuffer();
}

/**
 * A cell that a spreadsheet would run as a formula gets a leading apostrophe (CSV injection).
 * Phone numbers and other plain numbers such as "+94771234567" are left alone.
 */
export function csvSafe(value: Cell): Cell {
  if (typeof value !== "string") return value;
  if (/^[+-][\d\s()]+$/.test(value)) return value;
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

/** UTF-8 with a BOM so Excel shows Sinhala and Tamil names correctly. */
export function rsvpCsv(list: Cell[][]): string {
  return `\uFEFF${Papa.unparse(
    list.map((row) => row.map(csvSafe)),
    { newline: "\r\n" },
  )}`;
}
