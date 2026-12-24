import { redirect } from "next/navigation";

import { requireWeddingPage } from "@/lib/auth/session";

/** /setup opens the first tab. */
export default async function SetupIndex({ params }: PageProps<"/admin/weddings/[id]/setup">) {
  const { id } = await params;
  await requireWeddingPage(id, "edit");
  redirect(`/admin/weddings/${id}/setup/couple`);
}
