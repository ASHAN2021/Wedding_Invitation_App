import { io } from "next/cache";

import { assertWedding } from "@/lib/auth/session";
import { loadAllRsvps, loadDashGuests, loadRsvpLabels } from "@/lib/rsvp/admin";
import { summarizeRsvps } from "@/lib/rsvp/dashboard";
import { rsvpCsv, rsvpTable, rsvpXlsx, summaryTable } from "@/lib/rsvp/export";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { ActionError } from "@/lib/result";
import { utcToZonedParts } from "@/lib/time";
import { coupleName } from "@/lib/wedding-format";

/**
 * GET /api/export/<weddingId>?format=xlsx|csv — the full guest list with replies (Section 6.6).
 * The .xlsx also has a Summary sheet. Personal data, so it needs the "export" permission.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/export/[weddingId]">) {
  try {
    const { weddingId } = await ctx.params;
    const { wedding, user } = await assertWedding(weddingId, "export");
    if (!(await rateLimit(RATE_LIMITS.export, user.id)).allowed) {
      return Response.json(
        { ok: false, error: "Too many downloads. Wait a few minutes and try again." },
        { status: 429 },
      );
    }
    const format = new URL(request.url).searchParams.get("format") === "csv" ? "csv" : "xlsx";

    const [rows, labels] = await Promise.all([loadAllRsvps(wedding.id), loadRsvpLabels(wedding)]);
    const list = rsvpTable(rows, labels, wedding.timezone);
    await io();
    const today = utcToZonedParts(new Date(), wedding.timezone).date;
    const name = `rsvps-${wedding.customSlug ?? wedding.weddingCode}-${today}`;
    const headers = {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    };

    if (format === "csv") {
      return new Response(rsvpCsv(list), {
        headers: {
          ...headers,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${name}.csv"`,
        },
      });
    }
    const summary = summarizeRsvps(await loadDashGuests(wedding.id), {
      timeZone: wedding.timezone,
      mealKeys: labels.meals.map((m) => m.key),
      questions: labels.questions,
    });
    const title = `${coupleName(wedding)} — replies on ${today}`;
    const file = await rsvpXlsx(list, summaryTable(summary, labels, title));
    return new Response(new Uint8Array(file), {
      headers: {
        ...headers,
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${name}.xlsx"`,
      },
    });
  } catch (error) {
    if (error instanceof ActionError) {
      return Response.json({ ok: false, error: error.message }, { status: 404 });
    }
    console.error("RSVP export failed", error);
    return Response.json({ ok: false, error: "The export failed. Try again." }, { status: 500 });
  }
}
