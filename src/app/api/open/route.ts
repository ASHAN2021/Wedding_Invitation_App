import { z } from "zod";

import { isBot } from "@/lib/bots";
import { GUEST_CODE_LENGTH, isValidCode } from "@/lib/codes";
import { db } from "@/lib/db";
import { clientIp, rateLimit, RATE_LIMITS } from "@/lib/rate-limit";

const bodySchema = z.object({
  wedding: z.string().trim().min(1).max(60),
  guestCode: z.string(),
});

const noContent = () =>
  new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/**
 * POST /api/open — the invitation page calls this once the envelope is on screen (Section 5,
 * rule 4). First open: firstOpenedAt and status OPENED; every open: openCount + lastOpenedAt.
 * Link-preview bots and unknown codes are ignored; the answer is always 204 so it reveals nothing.
 */
export async function POST(request: Request) {
  if (isBot(request.headers.get("user-agent"))) return noContent();

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!isValidCode(body.guestCode, GUEST_CODE_LENGTH)) return noContent();

  const limit = await rateLimit(RATE_LIMITS.open, `${clientIp(request.headers)}:${body.guestCode}`);
  if (!limit.allowed) return noContent();

  const code = body.wedding.toLowerCase();
  const guest = await db.guest.findFirst({
    where: {
      guestCode: body.guestCode,
      deletedAt: null,
      wedding: {
        deletedAt: null,
        status: { not: "DRAFT" },
        OR: [{ weddingCode: code }, { customSlug: code }],
      },
    },
    select: { id: true, firstOpenedAt: true },
  });
  if (!guest) return noContent();

  const now = new Date();
  await db.guest.update({
    where: { id: guest.id },
    data: {
      openCount: { increment: 1 },
      lastOpenedAt: now,
      inviteStatus: "OPENED",
      ...(guest.firstOpenedAt ? {} : { firstOpenedAt: now }),
    },
  });
  return noContent();
}
