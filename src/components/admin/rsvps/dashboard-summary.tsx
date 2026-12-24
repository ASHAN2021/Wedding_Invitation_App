import Link from "next/link";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SIDE_LABEL } from "@/lib/guests/labels";
import type { RsvpLabels } from "@/lib/rsvp/answers";
import type { DashSummary } from "@/lib/rsvp/dashboard";
import { cn } from "@/lib/utils";

import { BarList, type BarRow, Donut, type DonutSlice, RepliesChart } from "./charts";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Stat({
  label,
  value,
  sub,
  href,
  strong,
}: {
  label: string;
  value: number;
  sub?: string;
  href?: string;
  strong?: boolean;
}) {
  const body = (
    <Card
      data-testid="stat"
      className={cn(
        "h-full gap-1 py-4",
        href && "transition-colors hover:bg-muted/60",
        strong && "border-2 border-primary/60",
      )}
    >
      <CardHeader className="px-4">
        <CardDescription>{label}</CardDescription>
      </CardHeader>
      <CardContent className="px-4">
        <p data-testid="stat-value" className="text-3xl font-semibold tabular-nums">
          {value}
        </p>
        {sub ? <p className="text-xs text-muted-foreground">{sub}</p> : null}
      </CardContent>
    </Card>
  );
  return href ? (
    <Link
      href={href}
      className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {body}
    </Link>
  ) : (
    body
  );
}

function ChartCard({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const headcountRow = (
  key: string,
  label: string,
  r: { invites: number; headcount: number; maybePeople: number },
): BarRow => ({
  key,
  label,
  value: r.headcount,
  note: r.maybePeople > 0 ? `+${r.maybePeople} maybe` : undefined,
  detail: `${plural(r.invites, "invitation", "invitations")} · ${plural(r.headcount, "person", "people")} attending${r.maybePeople > 0 ? ` · ${r.maybePeople} maybe` : ""}`,
});

export function DashboardSummary({
  s,
  labels,
  repliesHref,
  showMaybe,
}: {
  s: DashSummary;
  labels: RsvpLabels;
  /** Link to the replies tab; filters are appended. */
  repliesHref: string;
  showMaybe: boolean;
}) {
  const filter = (rsvp: string) => `${repliesHref}&rsvp=${rsvp}`;
  const slices: DonutSlice[] = [
    { key: "a", label: "Attending", value: s.attending, color: "var(--viz-attending)" },
    ...(showMaybe || s.maybe > 0
      ? [{ key: "m", label: "Maybe", value: s.maybe, color: "var(--viz-maybe)" }]
      : []),
    { key: "n", label: "Not attending", value: s.notAttending, color: "var(--viz-declined)" },
    { key: "x", label: "No reply", value: s.noReply, color: "var(--viz-noreply)" },
  ];

  return (
    <div className="grid gap-6">
      <section aria-label="Totals" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Stat
          label="People coming"
          value={s.headcount}
          strong
          sub={s.maybePeople > 0 ? `+${s.maybePeople} on maybe replies` : "on attending replies"}
          href={filter("ATTENDING")}
        />
        <Stat
          label="Invitations"
          value={s.invites}
          sub={`${plural(s.seatsOffered, "seat", "seats")} offered`}
          href={repliesHref}
        />
        <Stat
          label="Replied"
          value={s.replied}
          sub={
            s.invites > 0
              ? `${Math.round((s.replied / s.invites) * 100)}% of invitations`
              : undefined
          }
        />
        <Stat label="Attending" value={s.attending} sub="invitations" href={filter("ATTENDING")} />
        <Stat label="Not attending" value={s.notAttending} href={filter("NOT_ATTENDING")} />
        {showMaybe || s.maybe > 0 ? (
          <Stat label="Maybe" value={s.maybe} href={filter("MAYBE")} />
        ) : null}
        <Stat label="No reply yet" value={s.noReply} href={filter("NO_REPLY")} />
        <Stat
          label="Opened, no reply"
          value={s.openedNoReply}
          href={`${repliesHref}&rsvp=NO_REPLY&invite=OPENED`}
        />
        <Stat
          label="Not opened"
          value={s.notOpened}
          sub={s.notSent > 0 ? `${s.notSent} not sent yet` : undefined}
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Replies" description="Every invitation by its answer.">
          <Donut slices={slices} unit={["invitation", "invitations"]} />
        </ChartCard>
        <ChartCard
          title="People coming by side"
          description="People on attending replies; maybes shown apart."
        >
          <BarList
            label="People attending by side"
            rows={s.bySide.map((r) => headcountRow(r.side, SIDE_LABEL[r.side], r))}
          />
        </ChartCard>
        <ChartCard title="People coming by group">
          {s.byGroup.length === 0 ? (
            <p className="text-sm text-muted-foreground">No guests yet.</p>
          ) : (
            <BarList
              label="People attending by group"
              limit={8}
              rows={s.byGroup.map((r) =>
                headcountRow(r.group ?? "__none", r.group ?? "No group", r),
              )}
            />
          )}
        </ChartCard>
        <ChartCard title="Replies over time" description="Total replies received, day by day.">
          {s.overTime.length === 0 ? (
            <p className="text-sm text-muted-foreground">No replies yet.</p>
          ) : (
            <RepliesChart points={s.overTime} />
          )}
        </ChartCard>
        {labels.meals.length > 0 ? (
          <ChartCard title="Meals" description="Choices on attending and maybe replies, in people.">
            <BarList
              label="People per meal"
              rows={s.meals.map((m) => ({
                key: m.key,
                label: labels.meals.find((o) => o.key === m.key)?.label ?? m.key,
                value: m.people,
                detail: `${plural(m.invites, "invitation", "invitations")} · ${plural(m.people, "person", "people")}`,
              }))}
            />
          </ChartCard>
        ) : null}
        {labels.questions.map((q) => {
          const counts = s.questions.find((x) => x.id === q.id);
          if (!counts) return null;
          return (
            <ChartCard
              key={q.id}
              title={q.label}
              description={`${plural(counts.answered, "answer", "answers")} from guests who are coming.`}
            >
              {q.type === "TEXT" ? (
                <p className="text-sm text-muted-foreground">
                  Written answers are in the{" "}
                  <Link href={repliesHref} className="underline">
                    replies table
                  </Link>{" "}
                  and the export.
                </p>
              ) : (
                <BarList
                  label={`Answers to ${q.label}`}
                  rows={counts.counts.map((c) => ({
                    key: c.key,
                    label:
                      q.type === "YES_NO"
                        ? c.key === "yes"
                          ? "Yes"
                          : "No"
                        : (q.options.find((o) => o.key === c.key)?.label ?? c.key),
                    value: c.count,
                    detail: plural(c.count, "invitation", "invitations"),
                  }))}
                />
              )}
            </ChartCard>
          );
        })}
      </div>
    </div>
  );
}
