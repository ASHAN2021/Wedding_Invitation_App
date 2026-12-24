import { CalendarClock, TriangleAlert, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/admin/empty-state";
import { PageHeader } from "@/components/admin/page-header";
import { MessageLog } from "@/components/admin/send/message-log";
import { SendList } from "@/components/admin/send/send-list";
import { Button } from "@/components/ui/button";
import type { MessageKind } from "@/generated/prisma/enums";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  countNeedingUpdate,
  loadMessageLog,
  loadSendList,
  SEND_FILTERS,
  SEND_LIST_LIMIT,
  type SendFilter,
} from "@/lib/messages/send";
import { formatDateTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { getWhatsAppProvider } from "@/lib/whatsapp/provider";

export const metadata: Metadata = { title: "Send Invites" };

const TABS = [
  { key: "invite", label: "Invitations", kind: "INVITE" },
  { key: "reminder", label: "Reminders", kind: "REMINDER" },
  { key: "update", label: "Update", kind: "UPDATE" },
  { key: "log", label: "Message log", kind: null },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const FILTER_LABEL: Record<SendFilter, string> = {
  not_sent: "Not sent yet",
  sent: "Sent, not opened",
  opened: "Opened",
  invited: "Everyone invited",
  no_reply: "Invited, no reply yet",
  not_opened: "Invited, not opened yet",
  needs_update: "Invited before the change",
  all: "Everyone",
};
const TAB_FILTERS: Record<Exclude<TabKey, "log">, SendFilter[]> = {
  invite: ["not_sent", "sent", "opened", "all"],
  reminder: ["no_reply", "not_opened", "invited"],
  update: ["needs_update", "invited", "all"],
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function SendPage({
  params,
  searchParams,
}: PageProps<"/admin/weddings/[id]/send">) {
  const { id } = await params;
  const { wedding } = await requireWeddingPage(id, "edit");
  const raw = await searchParams;
  const tabKey = (TABS.find((t) => t.key === first(raw.tab))?.key ?? "invite") as TabKey;
  const base = `/admin/weddings/${id}/send`;

  const [guestCount, needUpdate] = await Promise.all([
    db.guest.count({ where: { weddingId: id, deletedAt: null } }),
    countNeedingUpdate(wedding),
  ]);

  const banners = (
    <>
      {wedding.status === "DRAFT" ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
        >
          <TriangleAlert className="size-4" aria-hidden />
          This wedding is not published yet, so guests who open their link will see &quot;not
          available yet&quot;.
          <Link href={`/admin/weddings/${id}/setup/publish`} className="font-medium underline">
            Publish it first
          </Link>
        </div>
      ) : null}
      {needUpdate > 0 && tabKey !== "update" ? (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 rounded-lg border border-blue-300 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-100"
        >
          <CalendarClock className="size-4" aria-hidden />
          The date or venue changed on {formatDateTime(wedding.scheduleChangedAt as Date)}, after{" "}
          {needUpdate} {needUpdate === 1 ? "guest was" : "guests were"} invited. Calendar links
          already show the new details.
          <Link href={`${base}?tab=update`} className="font-medium underline">
            Send them an update message
          </Link>
        </div>
      ) : null}
    </>
  );

  let body: React.ReactNode;
  if (guestCount === 0) {
    body = (
      <EmptyState
        icon={Users}
        title="No guests yet"
        description="Add guests first; each one gets a personal message and link."
        action={
          <Button asChild>
            <Link href={`/admin/weddings/${id}/guests`}>Go to Guests</Link>
          </Button>
        }
      />
    );
  } else if (tabKey === "log") {
    const limit = 100;
    body = <MessageLog entries={await loadMessageLog(id, limit)} limit={limit} />;
  } else {
    const tab = TABS.find((t) => t.key === tabKey) as { kind: MessageKind };
    const allowed = TAB_FILTERS[tabKey];
    const preferred: SendFilter =
      tabKey === "update" && needUpdate === 0 ? "invited" : (allowed[0] as SendFilter);
    const asked = first(raw.show) as SendFilter | undefined;
    const filter =
      asked && SEND_FILTERS.includes(asked) && allowed.includes(asked) ? asked : preferred;
    const q = (first(raw.q) ?? "").slice(0, 100);
    const list = await loadSendList(wedding, tab.kind, filter, q);
    body = (
      <SendList
        key={`${tabKey}:${filter}:${q}`}
        weddingId={id}
        kind={tab.kind}
        rows={list.rows}
        total={list.total}
        limit={SEND_LIST_LIMIT}
        filter={filter}
        filters={allowed.map((f) => ({ value: f, label: FILTER_LABEL[f] }))}
        q={q}
        automatic={getWhatsAppProvider().automatic}
      />
    );
  }

  return (
    <div className="grid gap-4">
      <PageHeader
        title="Send Invites"
        description={
          <>
            Each guest gets their own message and link. Messages use the templates from{" "}
            <Link href={`/admin/weddings/${id}/setup/messages`} className="underline">
              Wedding Setup
            </Link>
            , in the guest&apos;s language.
          </>
        }
      />
      {banners}
      <nav aria-label="Message type" className="flex gap-1 overflow-x-auto border-b">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === "invite" ? base : `${base}?tab=${t.key}`}
            aria-current={t.key === tabKey ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap",
              t.key === tabKey
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            {t.key === "update" && needUpdate > 0 ? ` (${needUpdate})` : ""}
          </Link>
        ))}
      </nav>
      {body}
    </div>
  );
}
