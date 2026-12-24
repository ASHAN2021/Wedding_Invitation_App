import type { Metadata } from "next";

import { InviteStatusPage } from "@/components/invitation/status-page";

export const metadata: Metadata = {
  title: { absolute: "Invitation not found" },
  robots: { index: false, follow: false },
};

/** Friendly 404 for an unknown wedding code (Section 5, rule 1). */
export default function NotFound() {
  return <InviteStatusPage titleKey="notFound.title" bodyKey="notFound.body" />;
}
