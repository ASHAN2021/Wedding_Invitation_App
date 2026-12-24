import type { WeddingStatus } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { STATUS_LABEL } from "@/lib/wedding-format";

const WEDDING_STATUS_STYLE: Record<WeddingStatus, string> = {
  DRAFT: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200",
  PUBLISHED: "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-200",
  ARCHIVED: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200",
};

export function WeddingStatusBadge({ status }: { status: WeddingStatus }) {
  return (
    <Badge variant="secondary" className={cn("border-0", WEDDING_STATUS_STYLE[status])}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}
