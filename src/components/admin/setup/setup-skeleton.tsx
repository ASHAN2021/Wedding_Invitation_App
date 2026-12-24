import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder for one setup tab while its data loads. */
export function SetupSkeleton() {
  return (
    <div className="grid gap-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-56" />
      <Skeleton className="h-40" />
    </div>
  );
}
