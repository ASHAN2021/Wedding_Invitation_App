import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/admin/page-header";
import { InvitePreview } from "@/components/admin/preview/invite-preview";
import { Button } from "@/components/ui/button";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { SAMPLE_GUEST_NAME } from "@/lib/i18n";
import { invitePath } from "@/lib/invitation/links";

export const metadata: Metadata = { title: "Preview" };

export default async function Page({ params }: PageProps<"/admin/weddings/[id]/preview">) {
  const { id } = await params;
  const { wedding } = await requireWeddingPage(id, "edit");
  const guests = await db.guest.findMany({
    where: { weddingId: id, deletedAt: null },
    select: { guestCode: true, displayName: true },
    orderBy: { displayName: "asc" },
    take: 500,
  });
  const published = wedding.status !== "DRAFT";

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Preview"
        description={
          published
            ? "The invitation exactly as a guest sees it."
            : "The invitation exactly as a guest will see it. Guests cannot open it until you publish."
        }
        actions={
          published ? (
            <Button variant="outline" asChild>
              <a
                href={invitePath(wedding.customSlug ?? wedding.weddingCode)}
                target="_blank"
                rel="noopener"
              >
                <ExternalLink aria-hidden="true" />
                Open the public link
              </a>
            </Button>
          ) : null
        }
      />
      <InvitePreview
        weddingId={id}
        guests={guests}
        sampleName={SAMPLE_GUEST_NAME[wedding.defaultLang]}
      />
    </div>
  );
}
