import { Badge } from "@/components/ui/badge";
import type { MessageChannel, MessageKind } from "@/generated/prisma/enums";
import { formatDateTime } from "@/lib/time";

const KIND: Record<MessageKind, string> = {
  INVITE: "Invitation",
  REMINDER: "Reminder",
  UPDATE: "Update",
};
const CHANNEL: Record<MessageChannel, string> = {
  WHATSAPP_LINK: "WhatsApp (tap to send)",
  WHATSAPP_API: "WhatsApp (automatic)",
  COPY: "Copied",
};

export interface LogEntry {
  id: string;
  createdAt: Date;
  kind: MessageKind;
  channel: MessageChannel;
  bodySnapshot: string;
  undoneAt: Date | null;
  guest: { displayName: string; deletedAt: Date | null };
  sentByUser: { name: string } | null;
}

/** Every message marked as sent, newest first (Section 6.5). */
export function MessageLog({ entries, limit }: { entries: LogEntry[]; limit: number }) {
  if (entries.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        No messages sent yet.
      </p>
    );
  }
  return (
    <div className="grid gap-2">
      <ul className="divide-y rounded-lg border">
        {entries.map((e) => (
          <li key={e.id} className="grid gap-1 p-3 text-sm" data-testid="log-entry">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium break-words">{e.guest.displayName}</span>
              <Badge variant="secondary">{KIND[e.kind]}</Badge>
              <span className="text-muted-foreground">{CHANNEL[e.channel]}</span>
              {e.undoneAt ? (
                <Badge variant="outline">Undone {formatDateTime(e.undoneAt)}</Badge>
              ) : null}
              {e.guest.deletedAt ? <Badge variant="outline">Guest deleted</Badge> : null}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatDateTime(e.createdAt)}
              {e.sentByUser ? ` · by ${e.sentByUser.name}` : ""}
            </p>
            <details>
              <summary className="cursor-pointer text-xs font-medium text-primary">Message</summary>
              <p className="mt-1 whitespace-pre-line text-muted-foreground">{e.bodySnapshot}</p>
            </details>
          </li>
        ))}
      </ul>
      {entries.length >= limit ? (
        <p className="text-xs text-muted-foreground">Showing the latest {limit} messages.</p>
      ) : null}
    </div>
  );
}
