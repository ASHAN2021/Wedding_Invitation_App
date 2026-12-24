"use client";

import { Check, ChevronsUpDown, Heart, List, Plus } from "lucide-react";
import Link from "next/link";

import type { SidebarWedding } from "@/components/admin/app-sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { coupleName, STATUS_LABEL } from "@/lib/wedding-format";

/** Top of the sidebar: the current wedding's name and a menu to jump to another one. */
export function WeddingSwitcher({
  weddings,
  current,
  canCreate,
}: {
  weddings: SidebarWedding[];
  current: SidebarWedding | null;
  canCreate: boolean;
}) {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg">
              <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Heart className="size-4" aria-hidden />
              </span>
              <span className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">
                  {current ? coupleName(current) : "Wedding Invitations"}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {current ? STATUS_LABEL[current.status] : "Choose a wedding"}
                </span>
              </span>
              <span className="sr-only">, switch wedding</span>
              <ChevronsUpDown className="ml-auto" aria-hidden />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
            align="start"
          >
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Weddings
            </DropdownMenuLabel>
            {weddings.length === 0 ? (
              <DropdownMenuItem disabled>No weddings yet</DropdownMenuItem>
            ) : (
              weddings.map((w) => (
                <DropdownMenuItem key={w.id} asChild>
                  <Link href={`/admin/weddings/${w.id}`}>
                    <span className="truncate">{coupleName(w)}</span>
                    {w.id === current?.id ? (
                      <Check className="ml-auto" aria-label="Current" />
                    ) : null}
                  </Link>
                </DropdownMenuItem>
              ))
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/admin">
                <List aria-hidden /> All weddings
              </Link>
            </DropdownMenuItem>
            {canCreate ? (
              <DropdownMenuItem asChild>
                <Link href="/admin?new=1">
                  <Plus aria-hidden /> New wedding
                </Link>
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
