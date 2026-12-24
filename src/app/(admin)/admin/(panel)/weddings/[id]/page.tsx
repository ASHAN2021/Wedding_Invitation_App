import { CalendarDays, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/admin/page-header";
import { WeddingStatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ACCESS_LABEL, canOnWedding } from "@/lib/permissions";
import { formatDateTime } from "@/lib/time";
import { coupleName } from "@/lib/wedding-format";

export const metadata: Metadata = { title: "Overview" };

export default async function WeddingOverviewPage({ params }: PageProps<"/admin/weddings/[id]">) {
  const { id } = await params;
  const { wedding, access } = await requireWeddingPage(id);

  const [byStatus, headcount] = await Promise.all([
    db.guest.groupBy({
      by: ["rsvpStatus"],
      where: { weddingId: id, deletedAt: null },
      _count: { _all: true },
    }),
    db.rsvp.aggregate({
      where: { status: "ATTENDING", guest: { weddingId: id, deletedAt: null } },
      _sum: { peopleCount: true },
    }),
  ]);
  const count = (status?: string) =>
    byStatus
      .filter((r) => !status || r.rsvpStatus === status)
      .reduce((sum, r) => sum + r._count._all, 0);
  const stats = [
    { label: "Invites", value: count() },
    { label: "Replied", value: count() - count("NO_REPLY") },
    { label: "Attending invites", value: count("ATTENDING") },
    { label: "People coming", value: headcount._sum.peopleCount ?? 0 },
  ];

  const venue = [wedding.venueName, wedding.hallName].filter(Boolean).join(", ");
  return (
    <div className="grid gap-6">
      <PageHeader
        title={coupleName(wedding)}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <WeddingStatusBadge status={wedding.status} />
            <span>Your access: {ACCESS_LABEL[access]}</span>
          </span>
        }
        actions={
          canOnWedding(access, "edit") ? (
            <Button asChild>
              <Link href={`/admin/weddings/${id}/setup`}>Open Wedding Setup</Link>
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardHeader>
              <CardTitle className="text-sm font-normal text-muted-foreground">{s.label}</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">{s.value}</CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm">
          <p className="flex items-center gap-2">
            <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
            {formatDateTime(wedding.startAt, wedding.timezone)} (Sri Lanka time)
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="size-4 text-muted-foreground" aria-hidden />
            {venue || <span className="text-muted-foreground">Venue not set yet</span>}
          </p>
          <p className="text-muted-foreground">
            Wedding code:{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">
              {wedding.weddingCode}
            </code>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
