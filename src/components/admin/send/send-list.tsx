"use client";

import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Link2,
  MessageCircle,
  Play,
  Search,
  Send,
  TriangleAlert,
  Undo2,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { InviteBadge, RsvpBadge } from "@/components/admin/guests/guest-badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MessageKind } from "@/generated/prisma/enums";
import { markSent, sendAutomatically, type SendState, undoMarkSent } from "@/lib/messages/actions";
import type { SendRow } from "@/lib/messages/send";
import { formatPhone } from "@/lib/phone";
import { formatDateTime } from "@/lib/time";
import { waMeUrl } from "@/lib/whatsapp/wame";

import { GuidedSend } from "./guided-send";

const PAGE = 50;
const CHANNEL_LABEL = { WHATSAPP_LINK: "WhatsApp", COPY: "copied", WHATSAPP_API: "automatic" };
const KIND_WORD: Record<MessageKind, string> = {
  INVITE: "Invitation",
  REMINDER: "Reminder",
  UPDATE: "Update",
};

export type Row = SendRow;

/** The guest list with ready-made messages (Section 6.5). */
export function SendList({
  weddingId,
  kind,
  rows,
  total,
  limit,
  filter,
  filters,
  q,
  automatic,
}: {
  weddingId: string;
  kind: MessageKind;
  rows: Row[];
  total: number;
  limit: number;
  filter: string;
  filters: { value: string; label: string }[];
  q: string;
  /** WHATSAPP_PROVIDER=cloud_api: show "Send automatically". */
  automatic: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [, startNav] = useTransition();
  const [pending, startTransition] = useTransition();
  const [states, setStates] = useState<Record<string, SendState>>({});
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [guided, setGuided] = useState<Row[] | null>(null);
  const [search, setSearch] = useState(q);
  const lastSearch = useRef(q);

  const nav = (patch: Record<string, string | undefined>) =>
    startNav(() => {
      const params = new URLSearchParams(window.location.search);
      for (const [k, v] of Object.entries(patch)) {
        if (v) params.set(k, v);
        else params.delete(k);
      }
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    });

  useEffect(() => {
    if (search === lastSearch.current) return;
    const timer = setTimeout(() => {
      lastSearch.current = search;
      nav({ q: search || undefined });
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `nav` changes every render
  }, [search]);

  const effective = (r: Row): Row => {
    const s = states[r.id];
    return s ? { ...r, inviteStatus: s.inviteStatus, sends: s.sends } : r;
  };
  const list = rows.map(effective);
  const pageCount = Math.max(1, Math.ceil(list.length / PAGE));
  const current = Math.min(page, pageCount - 1);
  const shown = list.slice(current * PAGE, current * PAGE + PAGE);
  const withoutPhone = list.filter((r) => !r.phoneE164).length;

  // INVITE/UPDATE go once per guest; reminders can go again.
  const queue = list.filter((r) => r.phoneE164 && (kind === "REMINDER" || r.sends.length === 0));

  /** Record a send; resolves to false if it failed. */
  const record = async (r: Row, channel: "WHATSAPP_LINK" | "COPY"): Promise<boolean> => {
    const result = await markSent({ weddingId, guestId: r.id, kind, channel });
    if (!result.ok) {
      toast.error(result.error);
      return false;
    }
    setStates((s) => ({ ...s, [r.id]: result.data }));
    return true;
  };

  const undo = (r: Row) => {
    const last = r.sends[0];
    if (!last) return;
    startTransition(async () => {
      const result = await undoMarkSent({ weddingId, logId: last.id });
      if (!result.ok) return void toast.error(result.error);
      setStates((s) => ({ ...s, [r.id]: result.data }));
      toast.success(`Marked ${r.displayName} as not sent.`);
    });
  };

  const copy = async (text: string, what: string, r: Row) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return void toast.error("Could not copy. Select the text and copy it by hand.");
    }
    toast.success(`${what} for ${r.displayName} copied.`, {
      action: { label: "Mark as sent", onClick: () => void record(r, "COPY") },
      duration: 8000,
    });
  };

  const auto = () =>
    startTransition(async () => {
      const result = await sendAutomatically({
        weddingId,
        kind,
        guestIds: queue.map((r) => r.id),
      });
      if (!result.ok) return void toast.error(result.error);
      toast.success(`${result.data.queued} messages queued.`);
    });

  return (
    <div className="grid gap-4">
      <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
        <Select value={filter} onValueChange={(v) => nav({ show: v })}>
          <SelectTrigger aria-label="Which guests" className="w-full sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {filters.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative sm:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or phone"
            aria-label="Search guests by name or phone"
            className="pl-8"
            maxLength={100}
          />
        </div>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          {automatic ? (
            <Button variant="outline" disabled={pending || queue.length === 0} onClick={auto}>
              <Send aria-hidden /> Send automatically
            </Button>
          ) : null}
          <Button disabled={queue.length === 0} onClick={() => setGuided(queue)}>
            <Play aria-hidden /> Send one by one ({queue.length})
          </Button>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        {total} {total === 1 ? "guest" : "guests"}
        {total > limit ? ` (showing the first ${limit})` : ""}.
        {withoutPhone > 0 ? (
          <span className="ml-1 inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
            <TriangleAlert className="size-4" aria-hidden />
            {withoutPhone} without a WhatsApp number: copy their message or link instead.
          </span>
        ) : null}
      </p>

      {list.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          {q ? "No guests match your search." : "Nobody here. Try another filter above."}
        </p>
      ) : (
        <ul className="grid gap-2">
          {shown.map((r) => {
            const last = r.sends[0];
            const open = expanded === r.id;
            return (
              <li
                key={r.id}
                data-testid={`send-row-${r.id}`}
                className="grid gap-3 rounded-lg border p-3 lg:grid-cols-[minmax(12rem,16rem)_1fr_auto] lg:items-start"
              >
                <div className="grid min-w-0 gap-1">
                  <span className="font-medium break-words">{r.displayName}</span>
                  {r.phoneE164 ? (
                    <span className="text-sm text-muted-foreground">
                      {formatPhone(r.phoneE164)}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-sm text-amber-700 dark:text-amber-400">
                      <TriangleAlert className="size-4" aria-hidden /> No WhatsApp number
                    </span>
                  )}
                  <span className="flex flex-wrap gap-1">
                    <InviteBadge status={r.inviteStatus} />
                    <RsvpBadge status={r.rsvpStatus} />
                  </span>
                </div>

                <div className="min-w-0">
                  <p
                    className={`text-sm whitespace-pre-line text-muted-foreground ${open ? "" : "line-clamp-2"}`}
                    lang={r.lang.toLowerCase()}
                  >
                    {r.text}
                  </p>
                  <button
                    type="button"
                    className="mt-1 text-xs font-medium text-primary hover:underline"
                    onClick={() => setExpanded(open ? null : r.id)}
                    aria-expanded={open}
                  >
                    {open ? "Show less" : "Show full message"}
                  </button>
                  {last ? (
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <span>
                        {KIND_WORD[kind]} sent {formatDateTime(new Date(last.at))} (
                        {CHANNEL_LABEL[last.channel]})
                        {r.sends.length > 1 ? ` · ${r.sends.length} times` : ""}
                      </span>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 font-medium text-primary hover:underline disabled:opacity-50"
                        onClick={() => undo(r)}
                        disabled={pending}
                      >
                        <Undo2 className="size-3" aria-hidden /> Undo
                      </button>
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2 lg:justify-end">
                  <Button asChild size="sm">
                    <a
                      href={waMeUrl(r.phoneE164, r.text)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void record(r, "WHATSAPP_LINK")}
                    >
                      <MessageCircle aria-hidden />
                      {r.phoneE164 ? "Send on WhatsApp" : "Choose chat on WhatsApp"}
                    </a>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void copy(r.text, "Message", r)}
                    aria-label={`Copy message for ${r.displayName}`}
                  >
                    <Copy aria-hidden /> Message
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void copy(r.link, "Link", r)}
                    aria-label={`Copy link for ${r.displayName}`}
                  >
                    <Link2 aria-hidden /> Link
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {pageCount > 1 ? (
        <nav aria-label="Pages" className="flex items-center justify-end gap-2 text-sm">
          <Button
            variant="outline"
            size="sm"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeft aria-hidden /> Previous
          </Button>
          <span>
            Page {current + 1} of {pageCount}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={current >= pageCount - 1}
            onClick={() => setPage(current + 1)}
          >
            Next <ChevronRight aria-hidden />
          </Button>
        </nav>
      ) : null}

      <GuidedSend
        kind={kind}
        queue={guided}
        onSend={(r) => record(r, "WHATSAPP_LINK")}
        onClose={() => setGuided(null)}
      />
    </div>
  );
}
