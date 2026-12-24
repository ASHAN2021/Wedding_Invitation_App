import type { Metadata } from "next";

import { AdminProviders } from "@/components/admin/providers";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Wedding Admin" },
  robots: { index: false, follow: false },
};

/** Everything under /admin: theme (light/dark), tooltips and toasts. */
export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return <AdminProviders>{children}</AdminProviders>;
}
