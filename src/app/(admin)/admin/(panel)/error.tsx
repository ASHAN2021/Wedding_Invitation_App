"use client";

import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { EmptyState } from "@/components/admin/empty-state";
import { Button } from "@/components/ui/button";

/** An admin page failed to load (Section 6, server errors): explain and offer a retry. */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest =
    error && typeof error === "object" && "digest" in error ? String(error.digest) : null;
  return (
    <EmptyState
      icon={TriangleAlert}
      title="Something went wrong"
      description={
        <>
          This page could not be loaded. Your saved work is safe. Try again, and if it keeps
          happening, share the error code below with whoever looks after this site.
          {digest ? (
            <span className="mt-2 block font-mono text-xs">Error code: {digest}</span>
          ) : null}
        </>
      }
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => retry()}>Try again</Button>
          <Button asChild variant="outline">
            <Link href="/admin">Back to weddings</Link>
          </Button>
        </div>
      }
    />
  );
}
