"use client";

import {
  CalendarClock,
  CalendarHeart,
  Image as ImageIcon,
  Languages,
  type LucideIcon,
  MailCheck,
  MessageSquareText,
  Music,
  Palette,
  Rocket,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

export const SETUP_TABS = [
  { slug: "couple", label: "Couple & family", icon: UsersRound },
  { slug: "venue", label: "Date & venue", icon: CalendarHeart },
  { slug: "timeline", label: "Event timeline", icon: CalendarClock },
  { slug: "photos", label: "Photos", icon: ImageIcon },
  { slug: "music", label: "Music", icon: Music },
  { slug: "theme", label: "Theme & sections", icon: Palette },
  { slug: "texts", label: "Texts & languages", icon: Languages },
  { slug: "rsvp", label: "RSVP settings", icon: MailCheck },
  { slug: "messages", label: "Message templates", icon: MessageSquareText },
  { slug: "publish", label: "Publish", icon: Rocket },
] as const satisfies readonly { slug: string; label: string; icon: LucideIcon }[];

/** Tab list: a scrolling row on phones, a vertical list on large screens. */
export function SetupNav({ weddingId }: { weddingId: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Setup sections" className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
      <ul className="flex gap-1 lg:flex-col">
        {SETUP_TABS.map((tab) => {
          const href = `/admin/weddings/${weddingId}/setup/${tab.slug}`;
          const active = pathname === href;
          const Icon = tab.icon;
          return (
            <li key={tab.slug} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors",
                  "hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  active ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
