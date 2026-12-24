import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ImportWizard } from "@/components/admin/guests/import-wizard";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { requireWeddingPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Import guests" };

export default async function ImportGuestsPage({
  params,
}: PageProps<"/admin/weddings/[id]/guests/import">) {
  const { id } = await params;
  await requireWeddingPage(id, "edit");
  return (
    <div className="grid max-w-4xl gap-4">
      <Button variant="ghost" size="sm" asChild className="justify-self-start">
        <Link href={`/admin/weddings/${id}/guests`}>
          <ArrowLeft aria-hidden /> Guests
        </Link>
      </Button>
      <PageHeader
        title="Import guests"
        description="Bring in your guest list from Excel or CSV. You can check every row before anything is saved."
      />
      <ImportWizard weddingId={id} />
    </div>
  );
}
