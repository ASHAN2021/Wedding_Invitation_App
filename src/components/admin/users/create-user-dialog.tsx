"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { Field, fieldA11y } from "@/components/admin/field";
import { TempPasswordDialog } from "@/components/admin/temp-password-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createUser } from "@/lib/users/actions";
import { type CreateUserInput, createUserSchema } from "@/lib/validation/users";

export function CreateUserDialog() {
  const [open, setOpen] = useState(false);
  const [temp, setTemp] = useState<{ password: string; email: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { name: "", email: "", role: "USER", password: "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await createUser(values);
      if (!result.ok) return void toast.error(result.error);
      toast.success(`Account created for ${values.name}.`);
      setOpen(false);
      form.reset();
      if (result.data.tempPassword)
        setTemp({ password: result.data.tempPassword, email: values.email });
    }),
  );

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button>
            <UserPlus aria-hidden /> New user
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New user</DialogTitle>
            <DialogDescription>
              After creating the account, assign it to a wedding from the user&apos;s menu.
            </DialogDescription>
          </DialogHeader>
          <form id="create-user" onSubmit={onSubmit} className="grid gap-4" noValidate>
            <Field id="user-name" label="Name" error={errors.name?.message}>
              <Input {...fieldA11y("user-name", errors.name?.message)} {...form.register("name")} />
            </Field>
            <Field id="user-email" label="Email" error={errors.email?.message}>
              <Input
                {...fieldA11y("user-email", errors.email?.message)}
                type="email"
                {...form.register("email")}
              />
            </Field>
            <Field id="user-role" label="Role">
              <Controller
                control={form.control}
                name="role"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="user-role" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USER">User (access per wedding)</SelectItem>
                      <SelectItem value="SUPER_ADMIN">Super Admin (everything)</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            <Field
              id="user-password"
              label="Password (optional)"
              error={errors.password?.message}
              hint="Leave empty to generate a temporary password."
            >
              <Input
                {...fieldA11y("user-password", errors.password?.message)}
                type="password"
                autoComplete="new-password"
                {...form.register("password")}
              />
            </Field>
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-user" disabled={pending}>
              {pending ? "Creating…" : "Create user"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <TempPasswordDialog
        password={temp?.password ?? null}
        email={temp?.email}
        onClose={() => setTemp(null)}
      />
    </>
  );
}
