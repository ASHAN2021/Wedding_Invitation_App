import type { Metadata } from "next";
import { io } from "next/cache";

import { EraseGuestsButton } from "@/components/admin/guests/erase-guests";
import { MembersManager } from "@/components/admin/members/members-manager";
import { PageHeader } from "@/components/admin/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { canEraseGuests } from "@/lib/guests/erase-rules";
import { canOnWedding } from "@/lib/permissions";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Settings" };

export default async function WeddingSettingsPage({
  params,
}: PageProps<"/admin/weddings/[id]/settings">) {
  const { id } = await params;
  const { user, wedding, access } = await requireWeddingPage(id, "manageMembers");
  const guestCount = await db.guest.count({ where: { weddingId: id } });
  await io();
  const eraseAllowed = canEraseGuests(wedding, new Date());
  const members = await db.weddingMember.findMany({
    where: { weddingId: id },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    select: { role: true, user: { select: { id: true, name: true, email: true, isActive: true } } },
  });

  return (
    <div className="grid gap-6">
      <PageHeader title="Settings" />
      <Card>
        <CardHeader>
          <CardTitle>People with access</CardTitle>
          <CardDescription>
            Wedding Admins can change everything for this wedding. Viewers can only look at the
            guest list and RSVP dashboard. Super Admins always have access and are not listed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MembersManager
            weddingId={id}
            currentUserId={user.id}
            members={members.map((m) => ({ ...m.user, role: m.role }))}
          />
        </CardContent>
      </Card>
      {canOnWedding(access, "eraseGuests") ? (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle>Delete all guest data</CardTitle>
            <CardDescription>
              After the wedding, remove every guest&apos;s name, phone number, reply, wish and
              message history for good. The wedding setup stays.{" "}
              {eraseAllowed
                ? `${guestCount} ${guestCount === 1 ? "guest" : "guests"} on the list.`
                : `Available after the wedding date (${formatDate(wedding.startAt, wedding.timezone)}), or once the wedding is archived.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EraseGuestsButton weddingId={id} guestCount={guestCount} allowed={eraseAllowed} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
