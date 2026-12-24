import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

import { guestListHref, type ListQuery } from "./list-query";

export function GuestsPagination({
  pathname,
  query,
  page,
  pageCount,
  filtered,
  pageSize,
}: {
  pathname: string;
  query: ListQuery;
  page: number;
  pageCount: number;
  filtered: number;
  pageSize: number;
}) {
  if (filtered === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(filtered, page * pageSize);
  const link = (p: number) => guestListHref(pathname, { ...query, page: p });
  return (
    <nav
      aria-label="Guest list pages"
      className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground"
    >
      <span>
        Showing {from}–{to} of {filtered}
      </span>
      {pageCount > 1 ? (
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild={page > 1} disabled={page <= 1}>
            {page > 1 ? (
              <Link href={link(page - 1)} scroll={false}>
                <ChevronLeft aria-hidden /> Previous
              </Link>
            ) : (
              <span>
                <ChevronLeft aria-hidden /> Previous
              </span>
            )}
          </Button>
          <span>
            Page {page} of {pageCount}
          </span>
          <Button
            variant="outline"
            size="sm"
            asChild={page < pageCount}
            disabled={page >= pageCount}
          >
            {page < pageCount ? (
              <Link href={link(page + 1)} scroll={false}>
                Next <ChevronRight aria-hidden />
              </Link>
            ) : (
              <span>
                Next <ChevronRight aria-hidden />
              </span>
            )}
          </Button>
        </div>
      ) : null}
    </nav>
  );
}
