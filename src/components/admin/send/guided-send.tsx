"use client";

import { CheckCircle2, MessageCircle, SkipForward } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import type { MessageKind } from "@/generated/prisma/enums";
import { formatPhone } from "@/lib/phone";
import { formatDateTime } from "@/lib/time";
import { waMeUrl } from "@/lib/whatsapp/wame";

import type { Row } from "./send-list";

const TITLE: Record<MessageKind, string> = {
  INVITE: "Send invitations one by one",
  REMINDER: "Send reminders one by one",
  UPDATE: "Send the update one by one",
};

/**
 * Guided bulk send (Section 6.5): one tap opens the next guest's WhatsApp chat with the message
 * filled in, and moves on. Browsers only open a new tab from a tap, so each guest needs one.
 */
export function GuidedSend({
  kind,
  queue,
  onSend,
  onClose,
}: {
  kind: MessageKind;
  /** Frozen when the flow starts; null = closed. */
  queue: Row[] | null;
  onSend: (row: Row) => Promise<boolean>;
  onClose: () => void;
}) {
  return (
    <Dialog open={queue !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        {queue ? <Flow kind={kind} queue={queue} onSend={onSend} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function Flow({
  kind,
  queue,
  onSend,
  onClose,
}: {
  kind: MessageKind;
  queue: Row[];
  onSend: (row: Row) => Promise<boolean>;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [sent, setSent] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const done = index >= queue.length;
  const current = queue[index];

  if (done || !current) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>All done</DialogTitle>
          <DialogDescription>
            {sent} sent{skipped > 0 ? `, ${skipped} skipped` : ""}.
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-center py-4">
          <CheckCircle2 className="size-12 text-green-600" aria-hidden />
        </div>
        <DialogFooter>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </>
    );
  }

  const last = current.sends[0];
  return (
    <>
      <DialogHeader>
        <DialogTitle>{TITLE[kind]}</DialogTitle>
        <DialogDescription>
          Tap the green button: WhatsApp opens with the message ready, press send there, then come
          back here for the next guest.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-1" aria-live="polite">
        <div className="flex justify-between text-sm">
          <span>
            Guest {index + 1} of {queue.length}
          </span>
          <span className="text-muted-foreground">{sent} sent</span>
        </div>
        <Progress value={(index / queue.length) * 100} aria-label="Progress" />
      </div>

      <div className="grid gap-2 rounded-lg border p-3">
        <div>
          <p className="font-medium break-words">{current.displayName}</p>
          <p className="text-sm text-muted-foreground">
            {current.phoneE164 ? formatPhone(current.phoneE164) : ""}
            {last ? ` · last sent ${formatDateTime(new Date(last.at))}` : ""}
          </p>
        </div>
        <p
          className="max-h-40 overflow-y-auto text-sm whitespace-pre-line text-muted-foreground"
          lang={current.lang.toLowerCase()}
        >
          {current.text}
        </p>
      </div>

      <DialogFooter className="gap-2 sm:justify-between">
        <Button variant="ghost" onClick={onClose}>
          Stop
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setSkipped((n) => n + 1);
              setIndex((i) => i + 1);
            }}
          >
            <SkipForward aria-hidden /> Skip
          </Button>
          <Button asChild className="bg-green-600 text-white hover:bg-green-700">
            <a
              href={waMeUrl(current.phoneE164, current.text)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                void onSend(current).then((ok) => ok && setSent((n) => n + 1));
                // Move on after the browser has followed this link; advancing inside the click
                // would swap the href to the next guest before the new tab opens.
                setTimeout(() => setIndex((i) => i + 1), 0);
              }}
            >
              <MessageCircle aria-hidden /> Open WhatsApp
            </a>
          </Button>
        </div>
      </DialogFooter>
    </>
  );
}
