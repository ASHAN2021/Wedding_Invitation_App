"use client";

import { Download, FileSpreadsheet, FileText, Printer } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** Excel / CSV downloads and the print-friendly list (Section 6.6). */
export function ExportMenu({ weddingId }: { weddingId: string }) {
  const base = `/api/export/${weddingId}`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Download aria-hidden /> Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <a href={`${base}?format=xlsx`} download>
            <FileSpreadsheet aria-hidden /> Excel (.xlsx) with summary
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={`${base}?format=csv`} download>
            <FileText aria-hidden /> CSV
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={`/admin/print/${weddingId}`} target="_blank">
            <Printer aria-hidden /> Print attendee list
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
