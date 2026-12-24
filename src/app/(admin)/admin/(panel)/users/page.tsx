import type { Metadata } from "next";

import { PageHeader } from "@/components/admin/page-header";
import { CreateUserDialog } from "@/components/admin/users/create-user-dialog";
import { UsersTable } from "@/components/admin/users/users-table";
import { requireGlobalPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { coupleName } from "@/lib/wedding-format";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage() {
  const me = await requireGlobalPage("manageUsers");
  const [users, weddings] = await Promise.all([
    db.user.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        memberships: {
          where: { wedding: { deletedAt: null } },
          select: {
            role: true,
            wedding: { select: { id: true, groomShortName: true, brideShortName: true } },
          },
        },
      },
    }),
    db.wedding.findMany({
      where: { deletedAt: null },
      orderBy: { startAt: "desc" },
      select: { id: true, groomShortName: true, brideShortName: true },
    }),
  ]);

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Users"
        description="Create accounts for couples and helpers, and choose which weddings they can open."
        actions={<CreateUserDialog />}
      />
      <UsersTable
        currentUserId={me.id}
        weddings={weddings.map((w) => ({ id: w.id, name: coupleName(w) }))}
        users={users.map((u) => ({
          ...u,
          memberships: u.memberships.map((m) => ({
            role: m.role,
            weddingId: m.wedding.id,
            weddingName: coupleName(m.wedding),
          })),
        }))}
      />
    </div>
  );
}
