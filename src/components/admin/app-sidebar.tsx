"use client";

import {
  CalendarHeart,
  Eye,
  Heart,
  History,
  LayoutDashboard,
  type LucideIcon,
  MailCheck,
  Music,
  Send,
  Settings,
  Settings2,
  Users,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";

import { UserMenu } from "@/components/admin/user-menu";
import { WeddingSwitcher } from "@/components/admin/wedding-switcher";
import type { WeddingStatus } from "@/generated/prisma/enums";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import type { SessionUser } from "@/lib/auth/session";
import { canOnWedding, type WeddingAccess, type WeddingAction } from "@/lib/permissions";

export interface SidebarWedding {
  id: string;
  groomShortName: string;
  brideShortName: string;
  status: WeddingStatus;
  access: WeddingAccess;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Hidden when the user's access does not allow this (the page checks again on the server). */
  needs: WeddingAction;
  exact?: boolean;
}

const weddingNav = (id: string): NavItem[] => [
  {
    href: `/admin/weddings/${id}`,
    label: "Overview",
    icon: LayoutDashboard,
    needs: "view",
    exact: true,
  },
  { href: `/admin/weddings/${id}/setup`, label: "Wedding Setup", icon: Settings2, needs: "edit" },
  { href: `/admin/weddings/${id}/guests`, label: "Guests", icon: UsersRound, needs: "view" },
  { href: `/admin/weddings/${id}/send`, label: "Send Invites", icon: Send, needs: "edit" },
  { href: `/admin/weddings/${id}/rsvps`, label: "RSVP Dashboard", icon: MailCheck, needs: "view" },
  { href: `/admin/weddings/${id}/preview`, label: "Preview", icon: Eye, needs: "edit" },
  { href: `/admin/weddings/${id}/activity`, label: "Activity", icon: History, needs: "view" },
  {
    href: `/admin/weddings/${id}/settings`,
    label: "Settings",
    icon: Settings,
    needs: "manageMembers",
  },
];

export function AppSidebar({ user, weddings }: { user: SessionUser; weddings: SidebarWedding[] }) {
  const pathname = usePathname();
  const params = useParams<{ id?: string }>();
  const { setOpenMobile } = useSidebar();
  const current = weddings.find((w) => w.id === params.id) ?? null;
  const isSuper = user.role === "SUPER_ADMIN";

  const isActive = (item: { href: string; exact?: boolean }) =>
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const link = (item: { href: string; label: string; icon: LucideIcon; exact?: boolean }) => (
    <SidebarMenuItem key={item.href}>
      <SidebarMenuButton asChild isActive={isActive(item)} tooltip={item.label}>
        <Link href={item.href} onClick={() => setOpenMobile(false)}>
          <item.icon aria-hidden />
          <span>{item.label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <WeddingSwitcher weddings={weddings} current={current} canCreate={isSuper} />
      </SidebarHeader>
      <SidebarContent>
        {current ? (
          <SidebarGroup>
            <SidebarGroupLabel>This wedding</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {weddingNav(current.id)
                  .filter((item) => canOnWedding(current.access, item.needs))
                  .map(link)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
        <SidebarGroup>
          <SidebarGroupLabel>{isSuper ? "Administration" : "Account"}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {link({
                href: "/admin",
                label: isSuper ? "Weddings" : "My weddings",
                icon: isSuper ? CalendarHeart : Heart,
                exact: true,
              })}
              {isSuper ? link({ href: "/admin/users", label: "Users", icon: Users }) : null}
              {isSuper ? link({ href: "/admin/music", label: "Music library", icon: Music }) : null}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
