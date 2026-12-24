import { CalendarDays, Users } from "lucide-react";
import Link from "next/link";

import { WeddingStatusBadge } from "@/components/admin/status-badge";
import { WeddingCardMenu } from "@/components/admin/weddings/wedding-card-menu";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ACCESS_LABEL, canOnWedding } from "@/lib/permissions";
import { formatDateTime } from "@/lib/time";
import type { WeddingCardData } from "@/lib/weddings/queries";
import { coupleName } from "@/lib/wedding-format";

export function WeddingCard({ wedding: w }: { wedding: WeddingCardData }) {
  const percent = w.guests ? Math.round((w.replied / w.guests) * 100) : 0;
  return (
    <Card className="relative transition-shadow hover:shadow-md">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div className="grid min-w-0 gap-1.5">
          <CardTitle className="truncate text-lg">
            {/* The stretched link makes the whole card clickable; the menu sits above it. */}
            <Link href={`/admin/weddings/${w.id}`} className="after:absolute after:inset-0">
              {coupleName(w)}
            </Link>
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <WeddingStatusBadge status={w.status} />
            {w.access !== "SUPER_ADMIN" ? (
              <span className="text-xs text-muted-foreground">{ACCESS_LABEL[w.access]}</span>
            ) : null}
          </div>
        </div>
        <div className="relative z-10">
          <WeddingCardMenu
            weddingId={w.id}
            name={coupleName(w)}
            status={w.status}
            can={{
              archive: canOnWedding(w.access, "archive"),
              duplicate: canOnWedding(w.access, "duplicate"),
              delete: canOnWedding(w.access, "delete"),
            }}
          />
        </div>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        <p className="flex items-center gap-2 text-muted-foreground">
          <CalendarDays className="size-4" aria-hidden />
          {formatDateTime(w.startAt, w.timezone)}
        </p>
        <p className="flex items-center gap-2 text-muted-foreground">
          <Users className="size-4" aria-hidden />
          {w.guests} {w.guests === 1 ? "invite" : "invites"}
        </p>
        <div className="grid gap-1.5">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Replies</span>
            <span>
              {w.replied} / {w.guests}
            </span>
          </div>
          <Progress value={percent} aria-label={`${percent}% of guests replied`} />
        </div>
      </CardContent>
    </Card>
  );
}
