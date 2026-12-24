import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";

import "./globals.css";

// Admin UI fonts. Not preloaded: every page shares this layout, and the guest invitation page
// uses its own fonts, so preloading would make every guest download fonts they never see.
const inter = Inter({ variable: "--font-sans", subsets: ["latin"], preload: false });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  // Absolute URLs for Open Graph images in link previews.
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: { default: "Wedding Invitations", template: "%s · Wedding Invitations" },
  description: "Digital wedding invitations with personal links, RSVP and WhatsApp sending.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
