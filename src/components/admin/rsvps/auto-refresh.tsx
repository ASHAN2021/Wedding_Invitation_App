"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** How often the dashboard asks the server for new replies (Section 6.6: every 30 seconds). */
export const REFRESH_MS = 30_000;

/**
 * Re-renders the page from the server every 30 seconds while the tab is visible, and right away
 * when the admin comes back to it. Form and dialog state is kept (router.refresh).
 */
export function AutoRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") startTransition(() => router.refresh());
    };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => startTransition(() => router.refresh())}
      title="Updates by itself every 30 seconds"
    >
      <RefreshCw className={cn(pending && "animate-spin motion-reduce:animate-none")} aria-hidden />
      {pending ? "Updating…" : "Refresh"}
    </Button>
  );
}
