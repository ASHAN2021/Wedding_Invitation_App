import { Suspense } from "react";

import { AppSidebar, type SidebarWedding } from "@/components/admin/app-sidebar";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { PageSkeleton } from "@/components/admin/page-skeleton";
import { listAccessibleWeddings, requireUser } from "@/lib/auth/session";

/**
 * Signed-in admin shell. The session is read inside Suspense boundaries (required with
 * Cache Components), so the frame renders instantly and the sidebar/page stream in.
 */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <Suspense fallback={<SidebarFallback />}>
        <SidebarLoader />
      </Suspense>
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur md:hidden">
          <SidebarTrigger aria-label="Open menu" />
          <span className="font-medium">Wedding Invitations</span>
        </header>
        <div className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-8">
          <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

async function SidebarLoader() {
  const user = await requireUser();
  const weddings: SidebarWedding[] = (await listAccessibleWeddings(user)).map((w) => ({
    id: w.id,
    groomShortName: w.groomShortName,
    brideShortName: w.brideShortName,
    status: w.status,
    access: w.access,
  }));
  return <AppSidebar user={user} weddings={weddings} />;
}

function SidebarFallback() {
  return <div className="hidden w-64 shrink-0 border-r bg-sidebar md:block" aria-hidden />;
}
