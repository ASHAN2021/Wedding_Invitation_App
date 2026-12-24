import { Download, FileSpreadsheet, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/admin/empty-state";
import { AddGuestButton } from "@/components/admin/guests/add-guest-button";
import { GuestsTable } from "@/components/admin/guests/guests-table";
import { GuestsToolbar } from "@/components/admin/guests/guests-toolbar";
import type { ListQuery } from "@/components/admin/guests/list-query";
import { GuestsPagination } from "@/components/admin/guests/pagination";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import type { Lang } from "@/generated/prisma/enums";
import { requireWeddingPage } from "@/lib/auth/session";
import { GUEST_PAGE_SIZE, listGuests } from "@/lib/guests/queries";
import { canOnWedding } from "@/lib/permissions";
import { guestListParamsSchema } from "@/lib/validation/guests";

export const metadata: Metadata = { title: "Guests" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function GuestsPage({
  params,
  searchParams,
}: PageProps<"/admin/weddings/[id]/guests">) {
  const { id } = await params;
  const { wedding, access } = await requireWeddingPage(id, "view");
  const canEdit = canOnWedding(access, "edit");

  const raw = await searchParams;
  const p = guestListParamsSchema.parse({
    q: first(raw.q) ?? "",
    side: first(raw.side),
    group: first(raw.group),
    invite: first(raw.invite),
    rsvp: first(raw.rsvp),
    sort: first(raw.sort),
    dir: first(raw.dir),
    page: first(raw.page),
  });
  const list = await listGuests(id, p, { contact: canEdit });

  const pathname = `/admin/weddings/${id}/guests`;
  const query: ListQuery = {
    q: p.q || undefined,
    side: p.side,
    group: p.group,
    invite: p.invite,
    rsvp: p.rsvp,
    sort: first(raw.sort) ? p.sort : undefined,
    dir: first(raw.dir) ? p.dir : undefined,
  };
  const langs: Lang[] = [
    wedding.defaultLang,
    ...wedding.enabledLangs.filter((l) => l !== wedding.defaultLang),
  ];
  const addProps = {
    weddingId: id,
    langs,
    groups: list.groups,
    defaultMaxSeats: wedding.defaultMaxSeats,
  };

  return (
    <div className="grid gap-4">
      <PageHeader
        title="Guests"
        description={
          list.total === 0
            ? "Each guest gets a personal invitation link."
            : `${list.total} ${list.total === 1 ? "invitation" : "invitations"} on the list.`
        }
        actions={
          canEdit ? (
            <>
              <Button variant="outline" asChild>
                <Link href={`${pathname}/import`}>
                  <FileSpreadsheet aria-hidden /> Import from Excel
                </Link>
              </Button>
              <AddGuestButton {...addProps} />
            </>
          ) : null
        }
      />

      {list.total === 0 ? (
        <EmptyState
          icon={Users}
          title="No guests yet"
          description={
            canEdit
              ? "Add your first guest, or import your list from Excel or CSV."
              : "The couple has not added any guests yet."
          }
          action={
            canEdit ? (
              <div className="flex flex-wrap justify-center gap-2">
                <AddGuestButton {...addProps} label="Add your first guest" />
                <Button variant="outline" asChild>
                  <Link href={`${pathname}/import`}>
                    <FileSpreadsheet aria-hidden /> Import from Excel
                  </Link>
                </Button>
                <Button variant="ghost" asChild>
                  <a href="/api/guests/template" download>
                    <Download aria-hidden /> Download template
                  </a>
                </Button>
              </div>
            ) : null
          }
        />
      ) : (
        <>
          <GuestsToolbar query={query} groups={list.groups} phoneSearch={canEdit} />
          {list.filtered === 0 ? (
            <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              No guests match these filters.
            </p>
          ) : (
            <GuestsTable
              weddingId={id}
              weddingPath={wedding.customSlug ?? wedding.weddingCode}
              pathname={pathname}
              query={query}
              rows={list.rows}
              canEdit={canEdit}
              langs={langs}
              groups={list.groups}
              defaultMaxSeats={wedding.defaultMaxSeats}
            />
          )}
          <GuestsPagination
            pathname={pathname}
            query={query}
            page={list.page}
            pageCount={list.pageCount}
            filtered={list.filtered}
            pageSize={GUEST_PAGE_SIZE}
          />
        </>
      )}
    </div>
  );
}
