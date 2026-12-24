import type { Metadata } from "next";

import { PageHeader } from "@/components/admin/page-header";
import { MusicLibrary } from "@/components/admin/music/music-library";
import { requireGlobalPage } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Music library" };

/** Super Admin: built-in tracks every wedding can choose from. */
export default async function MusicLibraryPage() {
  await requireGlobalPage("manageMusicLibrary");
  const [tracks, usage] = await Promise.all([
    db.musicTrack.findMany({ orderBy: [{ sortOrder: "asc" }, { title: "asc" }] }),
    db.wedding.groupBy({
      by: ["musicTrackKey"],
      where: { deletedAt: null, musicTrackKey: { not: null } },
      _count: { _all: true },
    }),
  ]);
  const usedBy = new Map(usage.map((u) => [u.musicTrackKey, u._count._all]));

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Music library"
        description="Royalty-free tracks couples can pick for their invitation. Only add music you are licensed to use."
      />
      <MusicLibrary
        tracks={tracks.map((t) => ({
          id: t.id,
          key: t.key,
          title: t.title,
          url: t.url,
          credit: t.credit ?? "",
          isActive: t.isActive,
          uploaded: t.storageKey !== null,
          usedBy: usedBy.get(t.key) ?? 0,
        }))}
      />
    </div>
  );
}
