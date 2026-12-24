"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { Field, fieldA11y } from "@/components/admin/field";
import { TempPasswordDialog } from "@/components/admin/temp-password-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { WeddingRole } from "@/generated/prisma/enums";
import { assignMember, inviteHelper, removeMember } from "@/lib/users/actions";
import { type InviteHelperInput, inviteHelperSchema } from "@/lib/validation/users";

interface Member {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  role: WeddingRole;
}

const ROLE_LABEL: Record<WeddingRole, string> = { ADMIN: "Wedding Admin", VIEWER: "Viewer" };

export function MembersManager({
  weddingId,
  currentUserId,
  members,
}: {
  weddingId: string;
  currentUserId: string;
  members: Member[];
}) {
  const [pending, startTransition] = useTransition();
  const [temp, setTemp] = useState<{ password: string; email: string } | null>(null);
  const form = useForm<InviteHelperInput>({
    resolver: zodResolver(inviteHelperSchema),
    defaultValues: { weddingId, name: "", email: "", role: "VIEWER" },
  });
  const { errors } = form.formState;

  const onInvite = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await inviteHelper(values);
      if (!result.ok) return void toast.error(result.error);
      toast.success(`${values.name} now has access.`);
      if (result.data.tempPassword)
        setTemp({ password: result.data.tempPassword, email: values.email });
      form.reset({ weddingId, name: "", email: "", role: values.role });
    }),
  );

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, message: string) =>
    startTransition(async () => {
      const result = await fn();
      if (result.ok) toast.success(message);
      else toast.error(result.error);
    });

  return (
    <div className="grid gap-6">
      {members.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No helpers yet. Invite the couple or a planner below.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {m.name}{" "}
                  {m.id === currentUserId ? (
                    <span className="text-muted-foreground">(you)</span>
                  ) : null}
                </p>
                <p className="truncate text-sm text-muted-foreground">{m.email}</p>
              </div>
              {!m.isActive ? <Badge variant="outline">Deactivated</Badge> : null}
              <Select
                value={m.role}
                disabled={pending}
                onValueChange={(role) =>
                  act(
                    () => assignMember({ weddingId, userId: m.id, role }),
                    `${m.name} is now ${ROLE_LABEL[role as WeddingRole]}.`,
                  )
                }
              >
                <SelectTrigger className="w-40" aria-label={`Role for ${m.name}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ADMIN">Wedding Admin</SelectItem>
                  <SelectItem value="VIEWER">Viewer</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={() => {
                  if (!window.confirm(`Remove ${m.name}'s access to this wedding?`)) return;
                  act(() => removeMember({ weddingId, userId: m.id }), `${m.name} was removed.`);
                }}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={onInvite} className="grid gap-4 rounded-lg border p-4" noValidate>
        <h3 className="font-medium">Invite a helper</h3>
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_180px]">
          <Field id="helper-name" label="Name" error={errors.name?.message}>
            <Input {...fieldA11y("helper-name", errors.name?.message)} {...form.register("name")} />
          </Field>
          <Field id="helper-email" label="Email" error={errors.email?.message}>
            <Input
              {...fieldA11y("helper-email", errors.email?.message)}
              type="email"
              {...form.register("email")}
            />
          </Field>
          <Field id="helper-role" label="Role">
            <Controller
              control={form.control}
              name="role"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="helper-role" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADMIN">Wedding Admin</SelectItem>
                    <SelectItem value="VIEWER">Viewer</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
        </div>
        <p className="text-sm text-muted-foreground">
          If they do not have an account yet, one is created with a temporary password for you to
          pass on.
        </p>
        <div>
          <Button type="submit" disabled={pending}>
            <UserPlus aria-hidden /> Give access
          </Button>
        </div>
      </form>

      <TempPasswordDialog
        password={temp?.password ?? null}
        email={temp?.email}
        onClose={() => setTemp(null)}
      />
    </div>
  );
}
