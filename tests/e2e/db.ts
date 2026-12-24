import { randomUUID } from "node:crypto";

import pg from "pg";

import { generateGuestCode, generateWeddingCode } from "../../src/lib/codes";
import { DEFAULT_SECTIONS } from "../../src/lib/wedding-defaults";

/**
 * Direct database access for E2E fixtures, in plain SQL (the generated Prisma client is ESM-only
 * and Playwright loads tests as CommonJS). Each test makes its own guest (and, when it needs other
 * settings, its own wedding) so parallel projects never share RSVP state.
 */
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });

export const DEMO_WEDDING = "demo2027";

export async function query<T extends pg.QueryResultRow>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return (await pool.query<T>(sql, params)).rows;
}

export interface GuestRow {
  id: string;
  guestCode: string;
  displayName: string;
  phoneE164: string | null;
  source: string;
  inviteStatus: string;
  rsvpStatus: string;
  openCount: number;
  groupName: string | null;
  sentAt: Date | null;
  maxSeats: number;
  firstOpenedAt: Date | null;
}

export interface RsvpRow {
  id: string;
  status: string;
  peopleCount: number;
  mealChoice: string | null;
  dietaryNotes: string | null;
  wishesMessage: string | null;
  wishesApproved: boolean;
  changedBy: string;
}

export async function weddingId(code: string): Promise<string> {
  const [row] = await query<{ id: string }>(`SELECT id FROM "Wedding" WHERE "weddingCode" = $1`, [
    code,
  ]);
  if (!row) throw new Error(`No wedding ${code}`);
  return row.id;
}

const created: string[] = [];

export async function makeGuest(
  weddingCode = DEMO_WEDDING,
  data: {
    displayName?: string;
    maxSeats?: number;
    phoneE164?: string | null;
    inviteStatus?: "NOT_SENT" | "SENT" | "OPENED";
  } = {},
): Promise<GuestRow> {
  const [guest] = await query<GuestRow>(
    `INSERT INTO "Guest" (id, "weddingId", "guestCode", "displayName", "maxSeats", "phoneE164",
       "inviteStatus", "updatedAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7, now()) RETURNING *`,
    [
      randomUUID(),
      await weddingId(weddingCode),
      generateGuestCode(),
      data.displayName ?? "E2E guest",
      data.maxSeats ?? 3,
      data.phoneE164 ?? null,
      data.inviteStatus ?? "NOT_SENT",
    ],
  );
  created.push((guest as GuestRow).id);
  return guest as GuestRow;
}

export async function getGuest(id: string): Promise<GuestRow> {
  const [row] = await query<GuestRow>(`SELECT * FROM "Guest" WHERE id = $1`, [id]);
  if (!row) throw new Error(`No guest ${id}`);
  return row;
}

export async function getRsvp(guestId: string): Promise<RsvpRow & { history: string[] }> {
  const [row] = await query<RsvpRow>(`SELECT * FROM "Rsvp" WHERE "guestId" = $1`, [guestId]);
  if (!row) throw new Error(`No RSVP for ${guestId}`);
  const history = await query<{ status: string }>(
    `SELECT status FROM "RsvpHistory" WHERE "rsvpId" = $1 ORDER BY "createdAt"`,
    [row.id],
  );
  return { ...row, history: history.map((h) => h.status) };
}

/** A fresh published wedding with a random code; delete it with `dropWedding`. */
export async function makeWedding(data: {
  allowPublicRsvp?: boolean;
  rsvpDeadline?: Date | null;
  /** Default: 90 days ahead. */
  startAt?: Date;
}): Promise<{ id: string; weddingCode: string }> {
  const [row] = await query<{ id: string; weddingCode: string }>(
    `INSERT INTO "Wedding" (id, "weddingCode", status, "brideFullName", "groomFullName",
       "brideShortName", "groomShortName", "sealInitials", "startAt", "rsvpDeadline",
       "allowPublicRsvp", "sectionsEnabled", "updatedAt")
     VALUES ($1, $2, 'PUBLISHED', 'Amaya Test', 'Dilan Test', 'Amaya', 'Dilan', 'D & A',
       $3, $4, $5, $6, now())
     RETURNING id, "weddingCode"`,
    [
      randomUUID(),
      generateWeddingCode(),
      data.startAt ?? new Date(Date.now() + 90 * 86_400_000),
      data.rsvpDeadline ?? null,
      data.allowPublicRsvp ?? false,
      JSON.stringify(DEFAULT_SECTIONS),
    ],
  );
  return row as { id: string; weddingCode: string };
}

export async function dropWedding(id: string): Promise<void> {
  await query(`DELETE FROM "Wedding" WHERE id = $1`, [id]);
}

/** Deletes the guests this worker made (other workers may still be using theirs). */
export async function dropTestGuests(): Promise<void> {
  await query(`DELETE FROM "Guest" WHERE id = ANY($1)`, [created.splice(0)]);
}
