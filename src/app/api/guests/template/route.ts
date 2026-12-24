import { getCurrentUser } from "@/lib/auth/session";
import { guestTemplateXlsx } from "@/lib/guests/spreadsheet";

/** GET /api/guests/template — the Excel template for guest import (signed-in admins only). */
export async function GET() {
  if (!(await getCurrentUser())) return new Response("Sign in first", { status: 401 });
  const file = await guestTemplateXlsx();
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="guest-list-template.xlsx"',
      "Cache-Control": "private, no-store",
    },
  });
}
