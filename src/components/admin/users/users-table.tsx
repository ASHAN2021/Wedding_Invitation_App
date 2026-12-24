"use client";

import { KeyRound, Link2, MoreHorizontal, UserCheck, UserX, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { TempPasswordDialog } from "@/components/admin/temp-password-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { UserRole, WeddingRole } from "@/generated/prisma/enums";
import { formatDateTime } from "@/lib/time";
import { adminResetPassword, assignMember, removeMember, setUserActive } from "@/lib/users/actions";

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: Date | null;
  memberships: { role: WeddingRole; weddingId: string; weddingName: string }[];
}

type Result = { ok: true; data?: unknown } | { ok: false; error: string };

/** Users list. A table on desktop, stacked cards on phones. */
export function UsersTable({
  users,
  weddings,
  currentUserId,
}: {
  users: UserRow[];
  weddings: { id: string; name: string }[];
  currentUserId: string;
}) {
  const [pending, startTransition] = useTransition();
  const [assignFor, setAssignFor] = useState<UserRow | null>(null);
  const [temp, setTemp] = useState<{ password: string; email: string } | null>(null);

  const act = (fn: () => Promise<Result>, message: string) =>
    startTransition(async () => {
      const result = await fn();
      if (result.ok) toast.success(message);
      else toast.error(result.error);
    });

  return (
    <>
      <div className="overflow-hidden rounded-lg border">
        <div className="hidden grid-cols-[1.4fr_1.6fr_2fr_1fr_48px] gap-4 border-b bg-muted/50 px-4 py-2 text-xs font-medium text-muted-foreground md:grid">
          <span>Name</span>
          <span>Email</span>
          <span>Weddings</span>
          <span>Last sign-in</span>
          <span className="sr-only">Actions</span>
        </div>
        <ul className="divide-y">
          {users.map((u) => (
            <li
              key={u.id}
              className="grid gap-2 px-4 py-3 md:grid-cols-[1.4fr_1.6fr_2fr_1fr_48px] md:items-center md:gap-4"
              data-testid={`user-row-${u.email}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{u.name}</span>
                {u.role === "SUPER_ADMIN" ? <Badge>Super Admin</Badge> : null}
                {!u.isActive ? <Badge variant="outline">Deactivated</Badge> : null}
              </div>
              <span className="truncate text-sm text-muted-foreground">{u.email}</span>
              <div className="flex flex-wrap gap-1.5">
                {u.role === "SUPER_ADMIN" ? (
                  <span className="text-sm text-muted-foreground">All weddings</span>
                ) : u.memberships.length === 0 ? (
                  <span className="text-sm text-muted-foreground">None</span>
                ) : (
                  u.memberships.map((m) => (
                    <Badge key={m.weddingId} variant="secondary" className="gap-1">
                      {m.weddingName} · {m.role === "ADMIN" ? "Admin" : "Viewer"}
                      <button
                        type="button"
                        className="rounded-full hover:bg-background/60"
                        aria-label={`Remove ${u.name} from ${m.weddingName}`}
                        disabled={pending}
                        onClick={() =>
                          act(
                            () => removeMember({ userId: u.id, weddingId: m.weddingId }),
                            `Removed from ${m.weddingName}.`,
                          )
                        }
                      >
                        <X className="size-3" aria-hidden />
                      </button>
                    </Badge>
                  ))
                )}
              </div>
              <span className="text-sm text-muted-foreground">
                {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Actions for ${u.name}`}
                    disabled={pending}
                  >
                    <MoreHorizontal aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {u.role !== "SUPER_ADMIN" ? (
                    <DropdownMenuItem onSelect={() => setAssignFor(u)}>
                      <Link2 aria-hidden /> Assign to wedding…
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem
                    onSelect={() => {
                      if (!window.confirm(`Reset ${u.name}'s password? They will be signed out.`))
                        return;
                      startTransition(async () => {
                        const result = await adminResetPassword({ userId: u.id });
                        if (!result.ok) return void toast.error(result.error);
                        if (result.data.tempPassword)
                          setTemp({ password: result.data.tempPassword, email: u.email });
                      });
                    }}
                  >
                    <KeyRound aria-hidden /> Reset password…
                  </DropdownMenuItem>
                  {u.id !== currentUserId ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant={u.isActive ? "destructive" : "default"}
                        onSelect={() =>
                          act(
                            () => setUserActive({ userId: u.id, active: !u.isActive }),
                            u.isActive ? `${u.name} was deactivated.` : `${u.name} was activated.`,
                          )
                        }
                      >
                        {u.isActive ? <UserX aria-hidden /> : <UserCheck aria-hidden />}
                        {u.isActive ? "Deactivate" : "Activate"}
                      </DropdownMenuItem>
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      </div>

      <AssignDialog
        user={assignFor}
        weddings={weddings}
        onClose={() => setAssignFor(null)}
        onAssign={(weddingId, role) => {
          const user = assignFor!;
          setAssignFor(null);
          act(
            () => assignMember({ userId: user.id, weddingId, role }),
            `${user.name} was given access.`,
          );
        }}
      />
      <TempPasswordDialog
        password={temp?.password ?? null}
        email={temp?.email}
        onClose={() => setTemp(null)}
      />
    </>
  );
}

function AssignDialog({
  user,
  weddings,
  onClose,
  onAssign,
}: {
  user: UserRow | null;
  weddings: { id: string; name: string }[];
  onClose: () => void;
  onAssign: (weddingId: string, role: WeddingRole) => void;
}) {
  const [weddingId, setWeddingId] = useState("");
  const [role, setRole] = useState<WeddingRole>("ADMIN");

  return (
    <Dialog
      open={user !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
          setWeddingId("");
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign {user?.name} to a wedding</DialogTitle>
          <DialogDescription>If they already have access, their role is updated.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="assign-wedding">Wedding</Label>
            <Select value={weddingId} onValueChange={setWeddingId}>
              <SelectTrigger id="assign-wedding" className="w-full">
                <SelectValue placeholder="Choose a wedding" />
              </SelectTrigger>
              <SelectContent>
                {weddings.map((w) => (
                  <SelectItem key={w.id} value={w.id}>
                    {w.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="assign-role">Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as WeddingRole)}>
              <SelectTrigger id="assign-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ADMIN">Wedding Admin (can edit)</SelectItem>
                <SelectItem value="VIEWER">Viewer (read only)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!weddingId} onClick={() => onAssign(weddingId, role)}>
            Assign
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
