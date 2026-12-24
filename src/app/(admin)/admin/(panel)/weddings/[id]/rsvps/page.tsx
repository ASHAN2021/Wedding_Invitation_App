import { MailCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/admin/empty-state";
import { GuestsToolbar } from "@/components/admin/guests/guests-toolbar";
import type { ListQuery } from "@/components/admin/guests/list-query";
import { GuestsPagination } from "@/components/admin/guests/pagination";
import { PageHeader } from "@/components/admin/page-header";
import { AutoRefresh } from "@/components/admin/rsvps/auto-refresh";
import { DashboardSummary } from "@/components/admin/rsvps/dashboard-summary";
import { ExportMenu } from "@/components/admin/rsvps/export-menu";
import { RsvpTable } from "@/components/admin/rsvps/rsvp-table";
import { WishesList } from "@/components/admin/rsvps/wishes-list";
import { Button } from "@/components/ui/button";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { GUEST_PAGE_SIZE } from "@/lib/guests/queries";
import { canOnWedding } from "@/lib/permissions";
import { listRsvps, loadDashGuests, loadRsvpLabels, loadWishes } from "@/lib/rsvp/admin";
import { summarizeRsvps } from "@/lib/rsvp/dashboard";
import { formatInZone } from "@/lib/time";
import { cn } from "@/lib/utils";
import { guestListParamsSchema } from "@/lib/validation/guests";

export const metadata: Metadata = { title: "RSVP Dashboard" };

const TABS = [
  { key: "summary", label: "Summary" },
  { key: "replies", label: "Replies" },
  { key: "wishes", label: "Wishes" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function RsvpDashboardPage({
  params,
  searchParams,
}: PageProps<"/admin/weddings/[id]/rsvps">) {
  const { id } = await params;
  const { wedding, access } = await requireWeddingPage(id, "view");
  const canEdit = canOnWedding(access, "edit");
  const canExport = canOnWedding(access, "export");
  const raw = await searchParams;
  const tab: TabKey = TABS.find((t) => t.key === first(raw.tab))?.key ?? "summary";
  const base = `/admin/weddings/${id}/rsvps`;

  const [guestCount, waitingWishes, labels] = await Promise.all([
    db.guest.count({ where: { weddingId: id, deletedAt: null } }),
    db.rsvp.count({
      where: {
        guest: { weddingId: id, deletedAt: null },
        wishesMessage: { not: null },
        wishesApproved: false,
      },
    }),
    loadRsvpLabels(wedding),
  ]);
  const when = (iso: string | null) =>
    iso
      ? formatInZone(new Date(iso), wedding.timezone, {
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
        })
      : "—";

  let body: React.ReactNode;
  if (guestCount === 0) {
    body = (
      <EmptyState
        icon={MailCheck}
        title="No guests yet"
        description="Replies appear here as guests answer their invitations."
        action={
          canEdit ? (
            <Button asChild>
              <Link href={`/admin/weddings/${id}/guests`}>Add guests</Link>
            </Button>
          ) : null
        }
      />
    );
  } else if (tab === "summary") {
    const summary = summarizeRsvps(await loadDashGuests(id), {
      timeZone: wedding.timezone,
      mealKeys: labels.meals.map((m) => m.key),
      questions: labels.questions,
    });
    body = (
      <DashboardSummary
        s={summary}
        labels={labels}
        repliesHref={`${base}?tab=replies`}
        showMaybe={wedding.allowMaybe}
      />
    );
  } else if (tab === "replies") {
    const p = guestListParamsSchema.parse({
      q: first(raw.q) ?? "",
      side: first(raw.side),
      group: first(raw.group),
      invite: first(raw.invite),
      rsvp: first(raw.rsvp),
      sort: first(raw.sort) ?? "replied",
      dir: first(raw.dir) ?? "desc",
      page: first(raw.page),
    });
    const list = await listRsvps(id, p, { contact: canEdit });
    const query: ListQuery = {
      tab: "replies",
      q: p.q || undefined,
      side: p.side,
      group: p.group,
      invite: p.invite,
      rsvp: p.rsvp,
      sort: p.sort,
      dir: p.dir,
    };
    body = (
      <div className="grid gap-4">
        <GuestsToolbar query={query} groups={list.groups} phoneSearch={canEdit} />
        {list.filtered === 0 ? (
          <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            No guests match these filters.
          </p>
        ) : (
          <RsvpTable
            weddingId={id}
            pathname={base}
            query={query}
            rows={list.rows.map((r) => ({
              ...r,
              repliedText: when(r.repliedAt),
              updatedText: when(r.updatedAt),
            }))}
            canEdit={canEdit}
            labels={labels}
            askDietary={wedding.askDietary}
            allowMaybe={wedding.allowMaybe}
          />
        )}
        <GuestsPagination
          pathname={base}
          query={query}
          page={list.page}
          pageCount={list.pageCount}
          filtered={list.filtered}
          pageSize={GUEST_PAGE_SIZE}
        />
      </div>
    );
  } else {
    const wishes = await loadWishes(id);
    body = (
      <div className="grid gap-4">
        {!wedding.showWishesWall ? (
          <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
            The wishes wall is turned off, so guests don&apos;t see any wishes yet.
            {canEdit ? (
              <>
                {" "}
                Turn it on in{" "}
                <Link href={`/admin/weddings/${id}/setup/rsvp`} className="font-medium underline">
                  Wedding Setup → RSVP
                </Link>
                .
              </>
            ) : null}
          </p>
        ) : null}
        {wishes.length === 0 ? (
          <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            No wishes yet. Guests can leave one with their reply.
          </p>
        ) : (
          <WishesList
            weddingId={id}
            canEdit={canEdit}
            wishes={wishes.map((w) => ({ ...w, atText: when(w.at) }))}
          />
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <PageHeader
        title="RSVP Dashboard"
        description="Who is coming, updated every 30 seconds."
        actions={
          <>
            <AutoRefresh />
            {canExport && guestCount > 0 ? <ExportMenu weddingId={id} /> : null}
          </>
        }
      />
      <nav aria-label="Dashboard sections" className="flex gap-1 overflow-x-auto border-b">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === "summary" ? base : `${base}?tab=${t.key}`}
            aria-current={t.key === tab ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap",
              t.key === tab
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            {t.key === "wishes" && waitingWishes > 0 ? ` (${waitingWishes} waiting)` : ""}
          </Link>
        ))}
      </nav>
      {body}
    </div>
  );
}
