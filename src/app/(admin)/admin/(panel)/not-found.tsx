import { SearchX } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/admin/empty-state";
import { Button } from "@/components/ui/button";

/**
 * Shown for unknown admin pages and for weddings the user cannot access.
 * Both cases look the same on purpose, so other weddings' existence is not revealed.
 */
export default function AdminNotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Page not found"
      description="This page does not exist, or you do not have access to it."
      action={
        <Button asChild variant="outline">
          <Link href="/admin">Back to weddings</Link>
        </Button>
      }
    />
  );
}
