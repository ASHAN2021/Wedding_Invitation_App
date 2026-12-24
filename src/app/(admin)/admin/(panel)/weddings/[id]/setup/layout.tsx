import { Eye } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/page-header";
import { LivePreview } from "@/components/admin/preview/live-preview";
import { SetupNav } from "@/components/admin/setup/setup-nav";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireWeddingPage } from "@/lib/auth/session";

/**
 * Wedding Setup (Section 6.3): tab list + the selected tab, and on wide screens a live preview
 * that refreshes after every save. Each tab page checks access itself.
 */
export default async function SetupLayout({
  children,
  params,
}: LayoutProps<"/admin/weddings/[id]/setup">) {
  const { id } = await params;
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Wedding Setup"
        description="Everything guests see on the invitation. Times are Sri Lanka time."
        actions={
          <Button variant="outline" asChild className="2xl:hidden">
            <Link href={`/admin/weddings/${id}/preview`}>
              <Eye aria-hidden="true" />
              Preview
            </Link>
          </Button>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] 2xl:grid-cols-[13rem_minmax(0,1fr)_19.5rem]">
        <div className="min-w-0 lg:sticky lg:top-4 lg:self-start">
          <SetupNav weddingId={id} />
        </div>
        <div className="min-w-0">{children}</div>
        <aside
          aria-label="Live preview"
          className="hidden 2xl:sticky 2xl:top-4 2xl:block 2xl:self-start"
        >
          <Suspense fallback={<Skeleton className="h-[624px] w-[312px] rounded-[2.2rem]" />}>
            <SetupLivePreview id={id} />
          </Suspense>
        </aside>
      </div>
    </div>
  );
}

async function SetupLivePreview({ id }: { id: string }) {
  const { wedding } = await requireWeddingPage(id, "edit");
  return <LivePreview weddingId={id} version={wedding.updatedAt.toISOString()} />;
}
