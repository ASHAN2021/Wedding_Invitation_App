import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { InvitationView } from "@/components/invitation/invitation-view";
import { InviteLoader } from "@/components/invitation/loader";
import { requireWeddingPage } from "@/lib/auth/session";
import { SAMPLE_GUEST_NAME } from "@/lib/i18n";
import { getInviteGuest, getInviteWeddingById } from "@/lib/invitation/data";
import type { InviteGuest } from "@/lib/invitation/types";

export const metadata: Metadata = { title: "Invitation preview" };

/**
 * The invitation as a guest sees it, for admins (Section 6.7): works for drafts, shows a
 * "Preview mode" banner and records nothing. Shown full screen or inside the Preview page's
 * phone frame. `?g=sample` uses a sample guest, `?g=<code>` a real one, no `g` the generic page;
 * `open=1` skips the envelope (live preview beside the setup forms).
 */
export default function Page(props: PageProps<"/admin/preview/[id]">) {
  return (
    <Suspense fallback={<InviteLoader />}>
      <Preview {...props} />
    </Suspense>
  );
}

async function Preview({ params, searchParams }: PageProps<"/admin/preview/[id]">) {
  const { id } = await params;
  await requireWeddingPage(id, "edit");
  const wedding = await getInviteWeddingById(id);
  if (!wedding) notFound();
  const { g, open } = await searchParams;
  let guest: InviteGuest | null = null;
  if (g === "sample") {
    guest = {
      id: null,
      code: null,
      displayName: SAMPLE_GUEST_NAME[wedding.defaultLang],
      maxSeats: wedding.rsvp.defaultMaxSeats,
      lang: null,
      rsvp: null,
    };
  } else if (typeof g === "string") {
    guest = await getInviteGuest(wedding.id, g);
  }
  await io();
  return (
    <InvitationView
      wedding={wedding}
      guest={guest}
      mode="preview"
      skipEnvelope={open === "1"}
      now={new Date()}
    />
  );
}
