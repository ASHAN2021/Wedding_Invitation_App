import type { Metadata } from "next";

import { InviteStatusPage } from "@/components/invitation/status-page";

export const metadata: Metadata = {
  title: { absolute: "Page not found" },
  robots: { index: false, follow: false },
};

/**
 * Any unknown address outside the admin panel. Guests are the likeliest visitors (a mistyped
 * link), so it looks like the invitation pages and speaks every language.
 */
export default function NotFound() {
  return <InviteStatusPage titleKey="missing.title" bodyKey="missing.body" />;
}
