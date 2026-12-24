"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  INVITE_STATUS_LABEL,
  INVITE_STATUSES,
  RSVP_STATUS_LABEL,
  RSVP_STATUSES,
  SIDE_LABEL,
  SIDES,
} from "@/lib/guests/labels";

import { guestListHref, type ListQuery } from "./list-query";

const ALL = "ALL";
const NO_GROUP = "__none";

/** Search box and filters. Everything lives in the URL, so a filtered list can be bookmarked. */
export function GuestsToolbar({
  query,
  groups,
  phoneSearch = true,
}: {
  query: ListQuery;
  groups: string[];
  /** False for Viewers, who cannot see phone numbers. */
  phoneSearch?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(query.q ?? "");
  const last = useRef(query.q ?? "");

  const go = (patch: Partial<ListQuery>) =>
    startTransition(() => {
      router.replace(guestListHref(pathname, { ...query, ...patch, page: undefined }), {
        scroll: false,
      });
    });

  // Search after a short pause in typing.
  useEffect(() => {
    if (q === last.current) return;
    const timer = setTimeout(() => {
      last.current = q;
      go({ q: q || undefined });
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `go` changes every render
  }, [q]);

  const filtered = Boolean(query.q || query.side || query.group || query.invite || query.rsvp);
  const filter = (
    label: string,
    key: "side" | "group" | "invite" | "rsvp",
    options: { value: string; label: string }[],
  ) => (
    <Select
      value={query[key] ?? ALL}
      onValueChange={(v) => go({ [key]: v === ALL ? undefined : v })}
    >
      <SelectTrigger aria-label={label} className="w-full sm:w-auto sm:min-w-36">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{label}: all</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center" aria-busy={pending}>
      <div className="relative sm:w-64">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={phoneSearch ? "Search name or phone" : "Search name or group"}
          aria-label={
            phoneSearch ? "Search guests by name or phone" : "Search guests by name or group"
          }
          className="pl-8"
          maxLength={100}
        />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {filter(
          "Side",
          "side",
          SIDES.map((s) => ({ value: s, label: SIDE_LABEL[s] })),
        )}
        {filter("Group", "group", [
          ...groups.map((g) => ({ value: g, label: g })),
          { value: NO_GROUP, label: "No group" },
        ])}
        {filter(
          "Invite",
          "invite",
          INVITE_STATUSES.map((s) => ({ value: s, label: INVITE_STATUS_LABEL[s] })),
        )}
        {filter(
          "RSVP",
          "rsvp",
          RSVP_STATUSES.map((s) => ({ value: s, label: RSVP_STATUS_LABEL[s] })),
        )}
      </div>
      {filtered ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setQ("");
            last.current = "";
            startTransition(() =>
              router.replace(guestListHref(pathname, { tab: query.tab }), { scroll: false }),
            );
          }}
        >
          <X aria-hidden /> Clear filters
        </Button>
      ) : null}
    </div>
  );
}
