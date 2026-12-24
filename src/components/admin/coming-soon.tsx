import { Construction } from "lucide-react";

import { EmptyState } from "@/components/admin/empty-state";
import { PageHeader } from "@/components/admin/page-header";

/** Placeholder for pages built in later phases. */
export function ComingSoon({
  title,
  phase,
  description,
}: {
  title: string;
  phase: number;
  description: string;
}) {
  return (
    <div className="grid gap-6">
      <PageHeader title={title} />
      <EmptyState
        icon={Construction}
        title={`Coming in Phase ${phase}`}
        description={description}
      />
    </div>
  );
}
