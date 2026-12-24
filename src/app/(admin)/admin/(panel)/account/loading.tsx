import { PageSkeleton } from "@/components/admin/page-skeleton";

// Suspense boundary for this segment, so navigating between admin pages shows a skeleton at once.
export default function Loading() {
  return <PageSkeleton />;
}
