import { HeartHandshake } from "lucide-react";
import type { Metadata } from "next";

import { CreateWeddingDialog } from "@/components/admin/weddings/create-wedding-dialog";
import { WeddingCard } from "@/components/admin/weddings/wedding-card";
import { EmptyState } from "@/components/admin/empty-state";
import { PageHeader } from "@/components/admin/page-header";
import { requireUser } from "@/lib/auth/session";
import { canGlobal } from "@/lib/permissions";
import { listWeddingCards } from "@/lib/weddings/queries";

export const metadata: Metadata = { title: "Weddings" };

export default async function WeddingsHomePage() {
  const user = await requireUser();
  const weddings = await listWeddingCards(user);
  const canCreate = canGlobal(user.role, "createWedding");

  return (
    <div className="grid gap-6">
      <PageHeader
        title={canCreate ? "Weddings" : "My weddings"}
        description={
          canCreate
            ? "Every wedding on this site. Create one, then assign Wedding Admins from Users."
            : "Weddings you have been given access to."
        }
        actions={canCreate && weddings.length > 0 ? <CreateWeddingDialog /> : null}
      />
      {weddings.length === 0 ? (
        <EmptyState
          icon={HeartHandshake}
          title="No weddings yet"
          description={
            canCreate
              ? "Create the first wedding with the couple's names and the date. You can fill in everything else later."
              : "You have not been added to a wedding yet. Ask the Super Admin or the couple to give you access."
          }
          action={canCreate ? <CreateWeddingDialog /> : null}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {weddings.map((w) => (
            <WeddingCard key={w.id} wedding={w} />
          ))}
        </div>
      )}
    </div>
  );
}
