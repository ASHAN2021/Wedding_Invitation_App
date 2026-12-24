"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { Field, fieldA11y } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loginAction } from "@/lib/auth/actions";
import { type LoginInput, loginSchema } from "@/lib/validation/auth";

export function LoginForm() {
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", callbackUrl: params.get("callbackUrl") ?? "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(
    (values) => {
      setError(null);
      startTransition(async () => {
        // On success the action redirects, so a result only comes back on failure.
        const result = await loginAction(values);
        if (!result.ok) setError(result.error);
      });
    },
    // A new attempt with missing fields: drop the previous attempt's message, so only the
    // field messages show.
    () => setError(null),
  );

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      {params.get("changed") ? (
        <p role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">
          Password changed. Please sign in with your new password.
        </p>
      ) : null}
      {params.get("reset") ? (
        <p role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">
          Your password has been reset. You can sign in now.
        </p>
      ) : null}
      <Field id="email" label="Email" error={errors.email?.message}>
        <Input
          {...fieldA11y("email", errors.email?.message)}
          type="email"
          autoComplete="email"
          inputMode="email"
          autoFocus
          {...form.register("email")}
        />
      </Field>
      <Field id="password" label="Password" error={errors.password?.message}>
        <Input
          {...fieldA11y("password", errors.password?.message)}
          type="password"
          autoComplete="current-password"
          {...form.register("password")}
        />
      </Field>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <Link
        href="/admin/forgot-password"
        className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        Forgot your password?
      </Link>
    </form>
  );
}
