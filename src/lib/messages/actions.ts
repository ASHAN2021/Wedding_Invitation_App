"use server";

import { z } from "zod";

import type { InviteStatus, MessageChannel } from "@/generated/prisma/enums";
import { parseInput, runAction } from "@/lib/actions";
import { logActivity } from "@/lib/activity";
import { assertWedding } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { type ActionResult, ActionError, ok } from "@/lib/result";
import { getWhatsAppProvider, ProviderNotAvailableError } from "@/lib/whatsapp/provider";

import { composeMessage, loadTemplates } from "./send";

const id = z.string().min(1).max(40);
const kind = z.enum(["INVITE", "REMINDER", "UPDATE"]);

const markSentSchema = z.object({
  weddingId: id,
  guestId: id,
  kind,
  channel: z.enum(["WHATSAPP_LINK", "COPY"]),
});

/** A guest's send state after a change, so the list can update without reloading. */
export interface SendState {
  guestId: string;
  inviteStatus: InviteStatus;
  sends: { id: string; at: Date; channel: MessageChannel }[];
}

async function sendState(guestId: string, k: z.infer<typeof kind>): Promise<SendState> {
  const guest = await db.guest.findUniqueOrThrow({
    where: { id: guestId },
    select: {
      inviteStatus: true,
      messages: {
        where: { kind: k, undoneAt: null },
        orderBy: { createdAt: "desc" },
        select: { id: true, createdAt: true, channel: true },
      },
    },
  });
  return {
    guestId,
    inviteStatus: guest.inviteStatus,
    sends: guest.messages.map((m) => ({ id: m.id, at: m.createdAt, channel: m.channel })),
  };
}

/**
 * Record that a message went out (Section 6.5): a MessageLog entry with the exact text, and the
 * guest becomes SENT (an OPENED guest stays OPENED). The text is composed here, not trusted
 * from the browser.
 */
export async function markSent(input: unknown): Promise<ActionResult<SendState>> {
  return runAction(async () => {
    const parsed = parseInput(markSentSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, guestId, kind: k, channel } = parsed.data;
    const { wedding, user } = await assertWedding(weddingId, "edit");

    const guest = await db.guest.findFirst({ where: { id: guestId, weddingId, deletedAt: null } });
    if (!guest) throw new ActionError("That guest was deleted. Reload the page.");
    const { text } = composeMessage(wedding, await loadTemplates(weddingId), guest, k);

    const now = new Date();
    const log = await db.$transaction(async (tx) => {
      const created = await tx.messageLog.create({
        data: {
          weddingId,
          guestId,
          kind: k,
          channel,
          bodySnapshot: text,
          status: "SENT",
          sentByUserId: user.id,
        },
      });
      await tx.guest.update({
        where: { id: guestId },
        data: {
          ...(guest.inviteStatus === "NOT_SENT" ? { inviteStatus: "SENT" } : {}),
          ...(guest.sentAt ? {} : { sentAt: now }),
        },
      });
      return created;
    });
    await logActivity({
      action: "message.sent",
      entityType: "MessageLog",
      entityId: log.id,
      weddingId,
      userId: user.id,
      meta: { guestId, kind: k, channel },
    });
    return ok(await sendState(guestId, k));
  });
}

const undoSchema = z.object({ weddingId: id, logId: id });

/**
 * Undo "mark as sent". When no other invite or reminder to the guest is left, an invite that was
 * never opened goes back to NOT_SENT.
 */
export async function undoMarkSent(input: unknown): Promise<ActionResult<SendState>> {
  return runAction(async () => {
    const parsed = parseInput(undoSchema, input);
    if (!parsed.ok) return parsed.result;
    const { weddingId, logId } = parsed.data;
    const { user } = await assertWedding(weddingId, "edit");

    const log = await db.messageLog.findFirst({
      where: { id: logId, weddingId, undoneAt: null },
      include: { guest: { select: { inviteStatus: true } } },
    });
    if (!log) throw new ActionError("That send was already undone. Reload the page.");

    await db.$transaction(async (tx) => {
      await tx.messageLog.update({ where: { id: log.id }, data: { undoneAt: new Date() } });
      const left = await tx.messageLog.findFirst({
        where: { guestId: log.guestId, undoneAt: null },
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      });
      if (!left) {
        await tx.guest.update({
          where: { id: log.guestId },
          data: {
            sentAt: null,
            ...(log.guest.inviteStatus === "SENT" ? { inviteStatus: "NOT_SENT" } : {}),
          },
        });
      } else {
        await tx.guest.update({ where: { id: log.guestId }, data: { sentAt: left.createdAt } });
      }
    });
    await logActivity({
      action: "message.undone",
      entityType: "MessageLog",
      entityId: log.id,
      weddingId,
      userId: user.id,
      meta: { guestId: log.guestId, kind: log.kind },
    });
    return ok(await sendState(log.guestId, log.kind));
  });
}

const autoSchema = z.object({ weddingId: id, kind, guestIds: z.array(id).min(1).max(2000) });

/**
 * "Send automatically" (WHATSAPP_PROVIDER=cloud_api). The provider is only a stub for now, so
 * this reports that clearly instead of pretending to send.
 */
export async function sendAutomatically(input: unknown): Promise<ActionResult<{ queued: number }>> {
  return runAction(async () => {
    const parsed = parseInput(autoSchema, input);
    if (!parsed.ok) return parsed.result;
    await assertWedding(parsed.data.weddingId, "edit");
    const provider = getWhatsAppProvider();
    if (!provider.automatic) {
      throw new ActionError("Automatic sending is off. Use the WhatsApp buttons instead.");
    }
    try {
      // TODO(cloud_api): compose each message, map it to the approved template, queue it and
      // write a MessageLog row (channel WHATSAPP_API, status QUEUED) per guest.
      await provider.send({ to: "", templateName: "", lang: "en", params: [] });
    } catch (error) {
      if (error instanceof ProviderNotAvailableError) throw new ActionError(error.message);
      throw error;
    }
    return ok({ queued: 0 });
  });
}
