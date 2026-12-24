import { assertWedding } from "@/lib/auth/session";
import { MAX_IMPORT_BYTES } from "@/lib/guests/import";
import { readGuestFile } from "@/lib/guests/spreadsheet";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { ActionError } from "@/lib/result";

/**
 * POST /api/guests/<weddingId>/parse — step 1 of the guest import: read an uploaded .xlsx/.csv
 * and return its header and rows as text. Nothing is saved; the import actions check every row.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/guests/[weddingId]/parse">) {
  try {
    const { weddingId } = await ctx.params;
    const { user } = await assertWedding(weddingId, "edit");
    if (!(await rateLimit(RATE_LIMITS.importParse, user.id)).allowed) {
      return Response.json(
        { ok: false, error: "Too many files in a short time. Wait a few minutes and try again." },
        { status: 429 },
      );
    }

    const declared = Number(request.headers.get("content-length") ?? "0");
    if (declared > MAX_IMPORT_BYTES + 64 * 1024) return tooLarge();
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return Response.json({ ok: false, error: "Choose a file to upload." }, { status: 400 });
    }
    if (file.size > MAX_IMPORT_BYTES) return tooLarge();

    const table = await readGuestFile(new Uint8Array(await file.arrayBuffer()));
    return Response.json({ ok: true, data: table });
  } catch (error) {
    if (error instanceof ActionError) {
      return Response.json({ ok: false, error: error.message }, { status: 400 });
    }
    console.error("Guest file parse failed", error);
    return Response.json(
      { ok: false, error: "That file could not be read. Try saving it again as .xlsx or .csv." },
      { status: 400 },
    );
  }
}

const tooLarge = () =>
  Response.json({ ok: false, error: "The file is larger than 2 MB." }, { status: 413 });
