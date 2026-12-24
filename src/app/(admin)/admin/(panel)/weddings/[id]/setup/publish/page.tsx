import type { Metadata } from "next";

import { PublishPanel } from "@/components/admin/setup/publish-panel";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { canOnWedding } from "@/lib/permissions";
import { publishChecklist } from "@/lib/weddings/checklist";

export const metadata: Metadata = { title: "Publish · Setup" };

export default async function Page({ params }: PageProps<"/admin/weddings/[id]/setup/publish">) {
  const { id } = await params;
  const { wedding, access } = await requireWeddingPage(id, "edit");
  const [hasMainPhoto, eventCount] = await Promise.all([
    db.photo.count({ where: { weddingId: id, type: "MAIN" } }).then(Boolean),
    db.event.count({ where: { weddingId: id } }),
  ]);
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");

  return (
    <PublishPanel
      key={`${wedding.status}:${wedding.customSlug ?? ""}`}
      weddingId={id}
      status={wedding.status}
      checklist={publishChecklist({ ...wedding, hasMainPhoto, eventCount })}
      canArchive={canOnWedding(access, "archive")}
      appUrl={appUrl}
      weddingCode={wedding.weddingCode}
      customSlug={wedding.customSlug ?? ""}
    />
  );
}
