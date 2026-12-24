import type { Metadata } from "next";

import { PhotosManager } from "@/components/admin/setup/photos-manager";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Photos · Setup" };

export default async function Page({ params }: PageProps<"/admin/weddings/[id]/setup/photos">) {
  const { id } = await params;
  await requireWeddingPage(id, "edit");
  const photos = await db.photo.findMany({
    where: { weddingId: id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      type: true,
      url: true,
      width: true,
      height: true,
      blurDataUrl: true,
      caption: true,
    },
  });
  const pick = (type: "MAIN" | "COVER") => photos.find((p) => p.type === type) ?? null;
  const gallery = photos.filter((p) => p.type === "GALLERY");

  return (
    <PhotosManager weddingId={id} main={pick("MAIN")} cover={pick("COVER")} gallery={gallery} />
  );
}
