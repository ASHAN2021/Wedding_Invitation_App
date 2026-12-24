"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Field, fieldA11y } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { changeOwnPassword } from "@/lib/auth/actions";
import { type ChangePasswordInput, changePasswordSchema } from "@/lib/validation/auth";

export function ChangePasswordForm() {
  const [pending, startTransition] = useTransition();
  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", password: "", confirm: "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      // On success the action signs out and redirects to the login page.
      const result = await changeOwnPassword(values);
      if (!result.ok) toast.error(result.error);
    }),
  );

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <Field id="currentPassword" label="Current password" error={errors.currentPassword?.message}>
        <Input
          {...fieldA11y("currentPassword", errors.currentPassword?.message)}
          type="password"
          autoComplete="current-password"
          {...form.register("currentPassword")}
        />
      </Field>
      <Field
        id="password"
        label="New password"
        error={errors.password?.message}
        hint="At least 10 characters"
      >
        <Input
          {...fieldA11y("password", errors.password?.message)}
          type="password"
          autoComplete="new-password"
          {...form.register("password")}
        />
      </Field>
      <Field id="confirm" label="Repeat new password" error={errors.confirm?.message}>
        <Input
          {...fieldA11y("confirm", errors.confirm?.message)}
          type="password"
          autoComplete="new-password"
          {...form.register("confirm")}
        />
      </Field>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Change password"}
        </Button>
      </div>
    </form>
  );
}
