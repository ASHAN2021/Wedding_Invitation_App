import type { Metadata } from "next";

import { MusicForm } from "@/components/admin/setup/music-form";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { lastSavedLabel } from "@/lib/weddings/setup-queries";

export const metadata: Metadata = { title: "Music · Setup" };

export default async function Page({ params }: PageProps<"/admin/weddings/[id]/setup/music">) {
  const { id } = await params;
  const { wedding } = await requireWeddingPage(id, "edit");
  const [tracks, updatedLabel] = await Promise.all([
    db.musicTrack.findMany({
      // Hidden tracks stay listed for a wedding that already uses one.
      where: { OR: [{ isActive: true }, { key: wedding.musicTrackKey ?? "" }] },
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: { key: true, title: true, url: true, credit: true },
    }),
    lastSavedLabel(wedding),
  ]);
  const source = wedding.musicTrackKey || !wedding.musicFileUrl ? "library" : "upload";

  return (
    <MusicForm
      weddingId={id}
      updatedAt={wedding.updatedAt.toISOString()}
      updatedLabel={updatedLabel}
      tracks={tracks}
      uploaded={
        wedding.musicFileUrl
          ? { url: wedding.musicFileUrl, name: wedding.musicFileName ?? "music.mp3" }
          : null
      }
      defaults={{
        musicEnabled: wedding.musicEnabled,
        source,
        musicTrackKey: wedding.musicTrackKey ?? tracks[0]?.key ?? "",
        musicStartSec: wedding.musicStartSec,
        musicVolume: wedding.musicVolume,
      }}
    />
  );
}
