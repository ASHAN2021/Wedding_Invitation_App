"use client";

import { useEffect } from "react";

// Survives React StrictMode's double effect in development: one report per page load.
const reported = new Set<string>();

/** Tells the server this guest opened their invitation (Section 5, rule 4). Live visits only. */
export function OpenTracker({ wedding, guestCode }: { wedding: string; guestCode: string }) {
  useEffect(() => {
    const key = `${wedding}:${guestCode}`;
    if (reported.has(key)) return;
    reported.add(key);
    void fetch("/api/open", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wedding, guestCode }),
      keepalive: true,
    }).catch(() => {
      // Best effort: a failed report never disturbs the guest.
    });
  }, [wedding, guestCode]);
  return null;
}
